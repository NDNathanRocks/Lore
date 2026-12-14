import { describe, expect, it } from 'vitest'
import { extractJSON } from '../../src/lib/ai/json'
import { analyseJD, draftStoryFromText, extractFacts, offlineBiographer, offlinePortrait, offlinePrep, offlineZoom } from '../../src/lib/heuristics'
import { levelFor, levelProgress, liveStreak, touchStreak } from '../../src/lib/level'
import { countI, countWe, hasNumber, isHumblebrag, lintAnswer, rulesCoach } from '../../src/lib/lint'
import { promptForDay } from '../../src/lib/prompts'
import { cardsForStory, schedule } from '../../src/lib/srs'
import { DEFAULT_PROFILE, storyFromDraft } from '../../src/lib/store'
import type { Story } from '../../src/lib/types'

const baseStory = (over: Partial<Story> = {}): Story => ({
  ...storyFromDraft(
    {
      title: 'Cut CI time',
      situation: 'Our CI took 20 minutes.',
      task: 'I owned the build pipeline.',
      action:
        'I profiled every step, found that tests ran serially, split them into 4 shards, cached node_modules between runs, and I removed two redundant lint passes after checking with the team.',
      result: 'CI dropped from 20 to 6 minutes, saving the team about 10 hours a week.',
      competencies: ['technical', 'impact'],
      proof: [{ kind: 'number', text: '20 → 6 minutes' }],
      when: '2026-05',
    },
    'manual',
  ),
  ...over,
})

describe('lint / rules coach', () => {
  it('counts I and we', () => {
    expect(countI('I did it and then I fixed my bug')).toBe(3)
    expect(countWe('We shipped our thing with the team')).toBe(3)
  })
  it('detects numbers and humblebrags', () => {
    expect(hasNumber('saved 10 hours')).toBe(true)
    expect(hasNumber('it went well')).toBe(false)
    expect(isHumblebrag("Ugh, can't believe they gave me the award")).toBe(true)
    expect(isHumblebrag('I won the award for the migration.')).toBe(false)
  })
  it('scores a strong story high and a weak one low', () => {
    const strong = rulesCoach(baseStory(), new Date('2026-12-01'))
    expect(strong.overall).toBeGreaterThan(80)
    const weak = rulesCoach(
      baseStory({
        situation: 'So there was this long project at my internship where everything was on fire and people were stressed, the deadline was close, the manager was away and there were many many moving parts involved overall.',
        task: 'We needed to fix it.',
        action: 'We worked on it.',
        result: '',
        proof: [],
        when: '2015',
      }),
      new Date('2026-12-01'),
    )
    expect(weak.overall).toBeLessThan(40)
    expect(weak.questions.length).toBeGreaterThan(0)
    expect(weak.checks.find((c) => c.id === 'ownership')!.score).toBeLessThan(0.5)
  })
  it('scores spoken answers', () => {
    const a = lintAnswer('At my internship our tests were slow. I profiled the suite, I split it into shards and I cached dependencies. As a result CI went from 20 to 6 minutes.')
    expect(a.star.action).toBe(true)
    expect(a.star.result).toBe(true)
    expect(a.hasNumber).toBe(true)
  })
})

describe('offline extraction', () => {
  it('pulls likes, dislikes, goals and traits', () => {
    const f = extractFacts("I love rock climbing. I hate small talk. I want to work on developer tools. I'm a night owl.")
    const kinds = f.map((x) => `${x.kind}:${x.text.toLowerCase()}`)
    expect(kinds).toContain('like:rock climbing')
    expect(kinds).toContain('dislike:small talk')
    expect(kinds).toContain('goal:work on developer tools')
    expect(kinds).toContain('trait:night owl')
  })
  it('stops a fact where the next "and I…" clause starts', () => {
    const kinds = extractFacts('I value honesty and I am a night owl.').map((x) => `${x.kind}:${x.text.toLowerCase()}`)
    expect(kinds).toContain('value:honesty')
    expect(kinds).toContain('trait:night owl')
  })
  it('drafts a story from a description of something done', () => {
    const d = draftStoryFromText('Fixed a nasty race condition in the payments service today. It was double charging users. Now zero duplicate charges for 3 days.')
    expect(d).toBeNull() // no "I" subject: not confidently a story
    const d2 = draftStoryFromText('I fixed a nasty race condition in the payments service today. It was double charging users. Now zero duplicate charges for 3 days.')
    expect(d2).not.toBeNull()
    expect(d2!.result).toMatch(/zero duplicate/)
    expect(d2!.competencies).toContain('technical')
  })
  it('biographer asks exactly one question', () => {
    const r = offlineBiographer('We shipped the scheduling tool today', 0)
    expect(r.story!.op).toBe('new')
    expect((r.reply.match(/\?/g) ?? []).length).toBe(1)
    expect(r.story).not.toBeNull()
    expect(r.reply).toMatch(/your part/i)
  })
})

describe('zoom, portrait, prep', () => {
  it('builds zoom levels of increasing length', () => {
    const z = offlineZoom(baseStory())
    expect(z.hook.split(' ').length).toBeLessThanOrEqual(30)
    expect(z.interview.length).toBeGreaterThan(z.short.length)
    expect(z.askBack).toMatch(/\?$/)
  })
  it('portrait names an archetype from stories', () => {
    const p = offlinePortrait({ ...DEFAULT_PROFILE, name: 'Sam', stage: 'New-grad software developer' }, [], [baseStory()])
    expect(p.archetype).toBe('The Optimizer')
    expect(p.lifeStory).toMatch(/Sam/)
  })
  it('prep maps JD competencies to stories and lists gaps', () => {
    const jd = 'Software Engineer at Acme. You will build scalable backend APIs, collaborate cross-functionally, and own performance. We value ownership and customer obsession.'
    const a = analyseJD(jd)
    expect(a.competencies).toContain('technical')
    expect(a.values).toContain('ownership')
    const sheet = offlinePrep(jd, [baseStory()])
    expect(sheet.picks[0].storyId).toBeTruthy()
    expect(sheet.gaps.length).toBeGreaterThan(0)
  })
})

describe('json extraction', () => {
  it('handles fences, prose and trailing commas', () => {
    expect(extractJSON('```json\n{"a":1}\n```')).toEqual({ a: 1 })
    expect(extractJSON('Sure! Here it is: {"a": {"b": "}"}} hope that helps')).toEqual({ a: { b: '}' } })
    expect(extractJSON('{"a":[1,2,],}')).toEqual({ a: [1, 2] })
    expect(() => extractJSON('no json')).toThrow()
  })
})

describe('srs', () => {
  it('grows intervals and resets on again', () => {
    const [card] = cardsForStory(baseStory(), [], 0)
    const g1 = schedule(card, 'good', 0)
    expect(g1.interval).toBe(1)
    const g2 = schedule(g1, 'good', 0)
    expect(g2.interval).toBe(4)
    const g3 = schedule(g2, 'good', 0)
    expect(g3.interval).toBe(10)
    const a = schedule(g3, 'again', 0)
    expect(a.reps).toBe(0)
    expect(a.lapses).toBe(1)
  })
  it('keeps scheduling when cards are rebuilt', () => {
    const s = baseStory()
    const cards = cardsForStory(s, [], 0).map((c) => ({ ...c, reps: 3, interval: 9 }))
    const rebuilt = cardsForStory({ ...s, action: 'I did something else entirely.' }, cards, 0)
    expect(rebuilt.find((c) => c.beat === 'action')!.reps).toBe(3)
  })
})

describe('levels and streaks', () => {
  it('levels up on a curve', () => {
    expect(levelFor(0)).toBe(1)
    expect(levelFor(50)).toBe(2)
    expect(levelFor(200)).toBe(3)
    expect(levelProgress(100).pct).toBeCloseTo(50 / 150)
  })
  it('counts consecutive days and uses freezes for gaps', () => {
    let s = touchStreak({ streak: 0, bestStreak: 0, freezes: 1 }, new Date(2026, 0, 1))
    expect(s.streak).toBe(1)
    s = touchStreak(s, new Date(2026, 0, 2))
    expect(s.streak).toBe(2)
    s = touchStreak(s, new Date(2026, 0, 4)) // missed one day, freeze covers it
    expect(s.streak).toBe(3)
    expect(s.usedFreeze).toBe(true)
    expect(s.freezes).toBe(0)
    s = touchStreak(s, new Date(2026, 0, 7)) // missed two, no freezes
    expect(s.streak).toBe(1)
    expect(s.bestStreak).toBe(3)
    expect(liveStreak(s, new Date(2026, 0, 8))).toBe(1)
    expect(liveStreak(s, new Date(2026, 0, 10))).toBe(0)
  })
})

describe('daily prompt', () => {
  it('is stable for a day and differs on skip', () => {
    const d = new Date(2026, 11, 16) // a Wednesday
    expect(promptForDay(d).id).toBe(promptForDay(d).id)
    expect(promptForDay(d, 1).id).not.toBe(promptForDay(d).id)
    expect(promptForDay(new Date(2026, 11, 14)).id).toBe('fresh-week') // Monday
  })
})

describe('offline follow-ups', () => {
  it('merges answers into the current draft', async () => {
    const { offlineBiographer } = await import('../../src/lib/heuristics')
    const first = offlineBiographer('We shipped the scheduling tool today', 0)
    const d = first.story!.draft
    const second = offlineBiographer('I built the booking calendar and the SMS reminders myself.', 2, { draft: d, lastQuestion: first.reply })
    expect(second.story!.op).toBe('update')
    expect(second.story!.draft.action).toMatch(/I built the booking calendar/)
    expect(second.reply).toMatch(/turn out/)
    const third = offlineBiographer('No-shows dropped 30% in the first month.', 4, { draft: second.story!.draft, lastQuestion: second.reply })
    expect(third.story!.draft.result).toMatch(/30%/)
    expect(third.story!.draft.proof.length).toBe(1)
    expect((third.reply.match(/\?/g) ?? []).length).toBe(1)
  })
})

describe('offline topic changes', () => {
  it('does not merge self-description into the current story', async () => {
    const { offlineBiographer } = await import('../../src/lib/heuristics')
    const first = offlineBiographer('I fixed the login bug that was locking out users.', 0)
    const r = offlineBiographer("I hate small talk. I value honesty. I'm a night owl.", 2, { draft: first.story!.draft, lastQuestion: first.reply })
    expect(r.story).toBeNull()
    expect(r.facts).toHaveLength(3)
  })
})
