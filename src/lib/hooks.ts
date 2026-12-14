import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { DEFAULT_PROFILE } from './store'
import type { Profile } from './types'

export function useProfile(): Profile | undefined {
  return useLiveQuery(async () => {
    const p = await db.profile.get('me')
    return p ? { ...DEFAULT_PROFILE, ...p, ai: { ...DEFAULT_PROFILE.ai, ...p.ai } } : { ...DEFAULT_PROFILE }
  })
}
export const useFacts = () => useLiveQuery(() => db.facts.orderBy('createdAt').toArray())
export const useStories = () => useLiveQuery(() => db.stories.orderBy('updatedAt').reverse().toArray())
export const useStory = (id?: string) => useLiveQuery(() => (id ? db.stories.get(id) : undefined), [id])
export const useMessages = () => useLiveQuery(() => db.messages.orderBy('createdAt').toArray())
export const useCards = () => useLiveQuery(() => db.cards.toArray())
export const useReflections = () => useLiveQuery(() => db.reflections.orderBy('createdAt').reverse().toArray())
export const usePractice = () => useLiveQuery(() => db.practice.orderBy('createdAt').reverse().toArray())
export const usePreps = () => useLiveQuery(() => db.preps.orderBy('createdAt').reverse().toArray())
