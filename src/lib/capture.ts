// The capture pipeline: user text -> biographer -> facts + story drafts -> profile.
import { db, uid } from './db'
import { toast } from './events'
import { XP } from './level'
import { dayKey } from './prompts'
import { addFacts, addMessage, award, createStory, getProfile, mergeIntoStory } from './store'
import type { Story } from './types'

const DRAFT_KEY = 'lore.currentDraft'
const DRAFT_WINDOW = 45 * 60_000

async function currentDraft(): Promise<Story | null> {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const { id, at } = JSON.parse(raw) as { id: string; at: number }
    if (Date.now() - at > DRAFT_WINDOW) return null
    return (await db.stories.get(id)) ?? null
  } catch {
    return null
  }
}
export const setDraft = (id: string) => localStorage.setItem(DRAFT_KEY, JSON.stringify({ id, at: Date.now() }))
export const clearDraft = () => localStorage.removeItem(DRAFT_KEY)

export interface CaptureResult {
  reply: string
  factCount: number
  storyId?: string
  storyOp?: 'new' | 'update'
  by: 'ai' | 'rules'
  error?: string
}

export async function capture(text: string, opts: { reflection?: { promptId: string; prompt: string } } = {}): Promise<CaptureResult> {
  const clean = text.trim()
  const profile = await getProfile()
  const [facts, history, draft] = await Promise.all([db.facts.toArray(), db.messages.orderBy('createdAt').toArray(), currentDraft()])

  const userText = opts.reflection ? `(Answering today's prompt: "${opts.reflection.prompt}")\n${clean}` : clean
  await addMessage({ role: 'user', text: opts.reflection ? `${opts.reflection.prompt}\n\n${clean}` : clean })

  if (opts.reflection) {
    await db.reflections.add({
      id: uid(),
      day: dayKey(),
      promptId: opts.reflection.promptId,
      prompt: opts.reflection.prompt,
      text: clean,
      createdAt: Date.now(),
    })
  }

  const { biographerTurn } = await import('./ai/tasks')
  const res = await biographerTurn(profile, facts, history, userText, draft)
  const source = opts.reflection ? 'reflection' : 'chat'
  const newFacts = await addFacts(res.data.facts, source)

  let storyId: string | undefined
  let storyOp: 'new' | 'update' | undefined
  const s = res.data.story
  if (s) {
    if (s.op === 'update' && draft) {
      await mergeIntoStory(draft.id, s.draft)
      storyId = draft.id
      storyOp = 'update'
    } else {
      const created = await createStory(s.draft, source, true)
      storyId = created.id
      storyOp = 'new'
    }
    setDraft(storyId)
  }

  const storyTitle = storyId ? (await db.stories.get(storyId))?.title : undefined
  await addMessage({
    role: 'biographer',
    text: res.data.reply,
    offline: res.by === 'rules',
    captured: {
      facts: newFacts.map((f) => `${f.kind}: ${f.text}`),
      stories: storyId ? [`${storyId}|${storyOp === 'update' ? 'Updated' : 'New story'}: ${storyTitle}`] : [],
    },
  })

  const points = newFacts.length * XP.fact + (storyOp === 'new' ? XP.story : storyOp === 'update' ? 5 : 0) + (opts.reflection ? XP.reflection : 0)
  await award(Math.max(points, 2), opts.reflection ? 'reflection saved' : newFacts.length || storyId ? 'captured' : undefined)
  if (res.error) toast(`AI unavailable, used the offline coach. ${res.error}`, 'warn')

  return { reply: res.data.reply, factCount: newFacts.length, storyId, storyOp, by: res.by, error: res.error }
}
