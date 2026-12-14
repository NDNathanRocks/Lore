// XP and streaks, deliberately light. Motivation, not a game.
import { dayKey } from './prompts'

export const XP = {
  fact: 5,
  story: 25,
  storyReady: 40,
  reflection: 15,
  quickdraw: 5,
  mock: 20,
  flashcard: 2,
  prep: 10,
  import: 15,
}

export const levelFor = (xp: number) => Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1
export const xpForLevel = (level: number) => 50 * (level - 1) ** 2

export function levelProgress(xp: number) {
  const level = levelFor(xp)
  const lo = xpForLevel(level)
  const hi = xpForLevel(level + 1)
  return { level, into: xp - lo, span: hi - lo, pct: (xp - lo) / (hi - lo) }
}

export const LEVEL_TITLES = [
  'Blank page',
  'First draft',
  'Taking notes',
  'Finding the thread',
  'Storyteller',
  'Main character',
  'Well told',
  'Legend in progress',
  'Living lore',
]
export const levelTitle = (level: number) => LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)]

export interface StreakState {
  streak: number
  bestStreak: number
  lastActiveDay?: string
  freezes: number
}

const daysBetween = (a: string, b: string) => {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000)
}

/** Register activity today. Missed days are covered by freezes (earned every 7 days, max 3). */
export function touchStreak(s: StreakState, now = new Date()): StreakState & { usedFreeze: boolean; earnedFreeze: boolean } {
  const today = dayKey(now)
  if (s.lastActiveDay === today) return { ...s, usedFreeze: false, earnedFreeze: false }
  let { streak, freezes } = s
  let usedFreeze = false
  if (!s.lastActiveDay) streak = 1
  else {
    const gap = daysBetween(s.lastActiveDay, today)
    if (gap === 1) streak += 1
    else if (gap > 1 && gap - 1 <= freezes) {
      freezes -= gap - 1
      usedFreeze = true
      streak += 1
    } else streak = 1
  }
  let earnedFreeze = false
  if (streak > 0 && streak % 7 === 0 && freezes < 3) {
    freezes += 1
    earnedFreeze = true
  }
  return { streak, bestStreak: Math.max(s.bestStreak, streak), lastActiveDay: today, freezes, usedFreeze, earnedFreeze }
}

/** For display: is the streak still alive (today or yesterday, or covered by freezes)? */
export function liveStreak(s: StreakState, now = new Date()): number {
  if (!s.lastActiveDay) return 0
  const gap = daysBetween(s.lastActiveDay, dayKey(now))
  return gap <= 1 + s.freezes ? s.streak : 0
}
