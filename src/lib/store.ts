// All writes go through here so XP, streaks, coaching and flashcards stay in sync.
import { db, TABLES, uid } from './db'
import { toast } from './events'
import type { FactDraft, StoryDraft } from './heuristics'
import { levelFor, touchStreak, XP } from './level'
import { rulesCoach, storyBasis } from './lint'
import { cardsForStory } from './srs'
import type { ChatMessage, Fact, Profile, Source, Story } from './types'

export const DEFAULT_PROFILE: Profile = {
  id: 'me',
  name: '',
  mode: 'career',
  xp: 0,
  streak: 0,
  bestStreak: 0,
  freezes: 2,
  ai: { provider: 'gemini', geminiModel: 'auto' },
  onboarded: false,
  createdAt: Date.now(),
}

export async function getProfile(): Promise<Profile> {
  const p = await db.profile.get('me')
  if (p) return { ...DEFAULT_PROFILE, ...p, ai: { ...DEFAULT_PROFILE.ai, ...p.ai } }
  const fresh = { ...DEFAULT_PROFILE, createdAt: Date.now() }
  await db.profile.put(fresh)
  return fresh
}

export async function updateProfile(patch: Partial<Profile>) {
  const p = await getProfile()
  await db.profile.put({ ...p, ...patch, id: 'me' })
}

/** Add XP and count today toward the streak. */
export async function award(points: number, label?: string) {
  const p = await getProfile()
  const before = levelFor(p.xp)
  const xp = p.xp + points
  const s = touchStreak(p)
  await db.profile.put({
    ...p,
    xp,
    streak: s.streak,
    bestStreak: s.bestStreak,
    lastActiveDay: s.lastActiveDay,
    freezes: s.freezes,
  })
  if (label) toast(`+${points} XP · ${label}`, 'xp')
  const after = levelFor(xp)
  if (after > before) toast(`Level ${after}! Your character grew.`, 'xp')
  if (s.usedFreeze) toast('A streak freeze covered the day you missed. Welcome back.', 'info')
  if (s.earnedFreeze) toast(`${s.streak}-day streak. You earned a streak freeze.`, 'xp')
}

/* --------------------------------- Facts -------------------------------- */

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim()

export async function addFacts(drafts: FactDraft[], source: Source): Promise<Fact[]> {
  if (!drafts.length) return []
  const existing = await db.facts.toArray()
  const keys = new Set(existing.map((f) => `${f.kind}:${norm(f.text)}`))
  const now = Date.now()
  const fresh: Fact[] = []
  for (const d of drafts) {
    const key = `${d.kind}:${norm(d.text)}`
    if (keys.has(key) || !norm(d.text)) continue
    keys.add(key)
    fresh.push({ id: uid(), kind: d.kind, text: d.text.trim(), evidence: d.evidence, source, createdAt: now, updatedAt: now })
  }
  if (fresh.length) await db.facts.bulkAdd(fresh)
  return fresh
}

export async function updateFact(id: string, patch: Partial<Fact>) {
  await db.facts.update(id, { ...patch, updatedAt: Date.now() })
}
export async function deleteFact(id: string) {
  await db.facts.delete(id)
}

/* -------------------------------- Stories ------------------------------- */

const SOCIAL_FRIENDLY = ['teamwork', 'growth', 'resilience', 'failure', 'initiative', 'communication']

export function defaultModes(competencies: string[]): string[] {
  const modes = ['career']
  if (competencies.some((c) => SOCIAL_FRIENDLY.includes(c))) modes.push('social')
  if (competencies.some((c) => ['resilience', 'growth', 'pressure'].includes(c))) modes.push('lockedin')
  return modes
}

export function storyFromDraft(d: StoryDraft, source: Source): Story {
  const now = Date.now()
  const story: Story = {
    id: uid(),
    title: d.title?.trim() || 'Untitled story',
    situation: d.situation ?? '',
    task: d.task ?? '',
    action: d.action ?? '',
    result: d.result ?? '',
    competencies: [...new Set(d.competencies ?? [])],
    modes: defaultModes(d.competencies ?? []),
    pride: d.pride ?? 3,
    impact: 3,
    proof: d.proof ?? [],
    when: d.when || new Date().toISOString().slice(0, 7),
    status: 'draft',
    source,
    createdAt: now,
    updatedAt: now,
  }
  story.coach = rulesCoach(story)
  return story
}

export async function createStory(d: StoryDraft, source: Source, silent = false): Promise<Story> {
  const story = storyFromDraft(d, source)
  if (source === 'import' || source === 'chat') {
    // imported/past stories: keep the date blank unless known, so recency isn't faked
    if (!d.when && source === 'import') story.when = undefined
  }
  story.coach = rulesCoach(story)
  await db.transaction('rw', db.stories, db.cards, async () => {
    await db.stories.add(story)
    await db.cards.bulkPut(cardsForStory(story, []))
  })
  if (!silent) await award(XP.story, 'new story')
  return story
}

export async function updateStory(id: string, patch: Partial<Story>): Promise<Story | undefined> {
  const prev = await db.stories.get(id)
  if (!prev) return
  const next: Story = { ...prev, ...patch, updatedAt: Date.now() }
  const basis = storyBasis(next)
  const proofChanged = JSON.stringify(prev.proof) !== JSON.stringify(next.proof) || prev.when !== next.when
  if (!patch.coach && (basis !== storyBasis(prev) || proofChanged)) {
    // keep AI tips around, but refresh the deterministic checks
    const rules = rulesCoach(next)
    next.coach = prev.coach?.by === 'ai' ? { ...prev.coach, checks: rules.checks, basis: prev.coach.basis } : rules
  }
  await db.transaction('rw', db.stories, db.cards, async () => {
    await db.stories.put(next)
    const existing = await db.cards.where('storyId').equals(id).toArray()
    const cards = cardsForStory(next, existing)
    const keep = new Set(cards.map((c) => c.id))
    await db.cards.bulkDelete(existing.filter((c) => !keep.has(c.id)).map((c) => c.id))
    await db.cards.bulkPut(cards)
  })
  if (prev.status !== 'ready' && next.status === 'ready') await award(XP.storyReady, 'story ready to tell')
  return next
}

export async function mergeIntoStory(id: string, d: StoryDraft) {
  const prev = await db.stories.get(id)
  if (!prev) return
  const pick = (a: string, b: string) => (b && b.trim().length >= a.trim().length * 0.6 ? b : a)
  return updateStory(id, {
    title: d.title || prev.title,
    situation: pick(prev.situation, d.situation),
    task: pick(prev.task, d.task),
    action: pick(prev.action, d.action),
    result: pick(prev.result, d.result),
    competencies: [...new Set([...prev.competencies, ...(d.competencies ?? [])])],
    proof: dedupeProof([...prev.proof, ...(d.proof ?? [])]),
    when: d.when || prev.when,
    pride: d.pride ?? prev.pride,
  })
}

const dedupeProof = (p: Story['proof']) => {
  const seen = new Set<string>()
  return p.filter((x) => {
    const k = norm(x.text)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

export async function deleteStory(id: string) {
  await db.transaction('rw', db.stories, db.cards, async () => {
    await db.stories.delete(id)
    await db.cards.where('storyId').equals(id).delete()
  })
}

/* --------------------------------- Chat --------------------------------- */

export async function addMessage(m: Omit<ChatMessage, 'id' | 'createdAt'> & { createdAt?: number }) {
  const msg: ChatMessage = { id: uid(), createdAt: Date.now(), ...m }
  await db.messages.add(msg)
  return msg
}

/* ------------------------------ Data control ---------------------------- */

export async function exportAll() {
  const out: Record<string, unknown[]> = {}
  for (const t of TABLES) out[t] = await db.table(t).toArray()
  // Never export API keys.
  out.profile = (out.profile as Profile[]).map((p) => ({
    ...p,
    ai: { provider: p.ai.provider, geminiModel: p.ai.geminiModel, anthropicModel: p.ai.anthropicModel, openaiBase: p.ai.openaiBase, openaiModel: p.ai.openaiModel },
  }))
  return { app: 'lore', version: 1, exportedAt: new Date().toISOString(), data: out }
}

export async function importAll(json: unknown, mode: 'merge' | 'replace' = 'merge') {
  const j = json as { app?: string; data?: Record<string, unknown[]> }
  if (!j || j.app !== 'lore' || !j.data) throw new Error('That file is not a Lore export.')
  const keepAI = (await getProfile()).ai
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = j.data![t]
      if (!Array.isArray(rows)) continue
      if (mode === 'replace') await db.table(t).clear()
      if (t === 'profile') {
        for (const r of rows as Profile[]) await db.profile.put({ ...DEFAULT_PROFILE, ...r, id: 'me', ai: { ...keepAI } })
      } else await db.table(t).bulkPut(rows)
    }
  })
}

export async function wipeAll() {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) await db.table(t).clear()
  })
  if (typeof localStorage !== 'undefined') localStorage.removeItem('lore.gemini.model')
}

export function exportMarkdown(profile: Profile, facts: Fact[], stories: Story[]): string {
  const lines: string[] = [`# ${profile.name || 'My'} Lore`, '']
  if (profile.portrait) {
    lines.push(`**${profile.portrait.archetype}**: ${profile.portrait.headline}`, '', profile.portrait.lifeStory, '')
  }
  const kinds = [...new Set(facts.map((f) => f.kind))]
  for (const k of kinds) {
    lines.push(`## ${k[0].toUpperCase()}${k.slice(1)}s`)
    for (const f of facts.filter((x) => x.kind === k)) lines.push(`- ${f.text}`)
    lines.push('')
  }
  lines.push('## Stories', '')
  for (const s of stories) {
    lines.push(`### ${s.title}`, `_${s.competencies.join(', ')}${s.when ? ` · ${s.when}` : ''}_`, '')
    if (s.zoom?.hook) lines.push(`> ${s.zoom.hook}`, '')
    lines.push(`- **Situation:** ${s.situation}`, `- **Task:** ${s.task}`, `- **Action:** ${s.action}`, `- **Result:** ${s.result}`)
    if (s.proof.length) lines.push(`- **Proof:** ${s.proof.map((p) => p.text).join('; ')}`)
    lines.push('')
  }
  return lines.join('\n')
}
