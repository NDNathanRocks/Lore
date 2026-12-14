import { beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { callJSON, setRawCaller } from '../../src/lib/ai/providers'
import { biographerTurn, coachStory } from '../../src/lib/ai/tasks'
import { db } from '../../src/lib/db'
import {
  addFacts,
  createStory,
  exportAll,
  getProfile,
  importAll,
  mergeIntoStory,
  updateProfile,
  updateStory,
  wipeAll,
} from '../../src/lib/store'

beforeEach(async () => {
  setRawCaller(null)
  await wipeAll().catch(() => {})
})

const draft = {
  title: 'Shipped scheduling tool',
  situation: 'Clinic booked by phone.',
  task: 'I built the frontend.',
  action: 'I built the booking flow in React.',
  result: '',
  competencies: ['technical'],
  proof: [],
}

describe('store', () => {
  it('dedupes facts', async () => {
    await addFacts([{ kind: 'like', text: 'Rock climbing' }], 'chat')
    const again = await addFacts([{ kind: 'like', text: 'rock climbing!' }, { kind: 'dislike', text: 'Small talk' }], 'chat')
    expect(again).toHaveLength(1)
    expect(await db.facts.count()).toBe(2)
  })

  it('creates a story with coaching, cards and XP', async () => {
    const s = await createStory(draft, 'chat')
    expect(s.coach?.by).toBe('rules')
    expect(await db.cards.where('storyId').equals(s.id).count()).toBeGreaterThan(0)
    expect((await getProfile()).xp).toBe(25)
    expect((await getProfile()).streak).toBe(1)
  })

  it('updates rules coaching when STAR changes and awards ready', async () => {
    const s = await createStory(draft, 'chat', true)
    const before = s.coach!.overall
    const next = await updateStory(s.id, { result: 'Cut phone bookings by 40% in the first month.', status: 'ready' })
    expect(next!.coach!.overall).toBeGreaterThan(before)
    expect((await getProfile()).xp).toBe(40)
  })

  it('merges follow-up details into a draft', async () => {
    const s = await createStory(draft, 'chat', true)
    await mergeIntoStory(s.id, { ...draft, result: 'Bookings by phone dropped 40%.', proof: [{ kind: 'number', text: '40% fewer calls' }] })
    const got = await db.stories.get(s.id)
    expect(got!.result).toMatch(/40%/)
    expect(got!.proof).toHaveLength(1)
  })

  it('exports without keys and re-imports', async () => {
    await updateProfile({ name: 'Sam', ai: { provider: 'gemini', geminiKey: 'SECRET' } })
    await createStory(draft, 'chat', true)
    const dump = await exportAll()
    expect(JSON.stringify(dump)).not.toContain('SECRET')
    await wipeAll()
    await updateProfile({ ai: { provider: 'gemini', geminiKey: 'NEWKEY' } })
    await importAll(dump, 'replace')
    const p = await getProfile()
    expect(p.name).toBe('Sam')
    expect(p.ai.geminiKey).toBe('NEWKEY')
    expect(await db.stories.count()).toBe(1)
    await expect(importAll({ nope: 1 })).rejects.toThrow(/not a Lore export/)
  })
})

describe('AI layer', () => {
  it('validates, repairs once, then succeeds', async () => {
    let calls = 0
    setRawCaller(async () => {
      calls++
      return calls === 1 ? '{"wrong": true}' : '```json\n{"ok": true}\n```'
    })
    const out = await callJSON({ provider: 'gemini', geminiKey: 'x' }, {
      system: 's',
      turns: [{ role: 'user', text: 'hi' }],
      schema: z.object({ ok: z.boolean() }),
    })
    expect(out.ok).toBe(true)
    expect(calls).toBe(2)
  })

  it('falls back to rules with a visible error when AI output is garbage', async () => {
    setRawCaller(async () => 'not json at all')
    const p = await getProfile()
    const r = await biographerTurn({ ...p, ai: { provider: 'gemini', geminiKey: 'x' } }, [], [], 'I love hiking', null)
    expect(r.by).toBe('rules')
    expect(r.error).toBeTruthy()
    expect(r.data.facts[0].text).toBe('Hiking')
  })

  it('uses AI output when valid and filters unknown competency ids', async () => {
    setRawCaller(async () =>
      JSON.stringify({
        reply: 'Nice. What was your part?',
        facts: [{ kind: 'skill', text: 'React' }, { kind: 'weird', text: 'Something' }],
        story: { op: 'new', draft: { ...draft, competencies: ['technical', 'made-up'], when: '2026-11', pride: 9 } },
      }),
    )
    const p = await getProfile()
    const r = await biographerTurn({ ...p, ai: { provider: 'gemini', geminiKey: 'x' } }, [], [], 'We shipped it', null)
    expect(r.by).toBe('ai')
    expect(r.data.story!.draft.competencies).toEqual(['technical'])
    expect(r.data.story!.draft.pride).toBe(5)
    expect(r.data.facts[1].kind).toBe('fact')
  })

  it('offline mode needs no key and reports no error', async () => {
    const p = await getProfile()
    const s = await createStory(draft, 'chat', true)
    const r = await coachStory({ ...p, ai: { provider: 'offline' } }, s)
    expect(r.by).toBe('rules')
    expect(r.error).toBeUndefined()
  })
})
