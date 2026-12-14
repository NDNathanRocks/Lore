// A small SM-2-style scheduler for story-beat flashcards.
import { firstSentenceOf } from './text'
import type { Card, Story } from './types'

const DAY = 86_400_000

export type Grade = 'again' | 'hard' | 'good' | 'easy'

export function schedule(card: Card, grade: Grade, now = Date.now()): Card {
  let { ease, interval, reps, lapses } = card
  if (grade === 'again') {
    lapses += 1
    reps = 0
    interval = 0
    ease = Math.max(1.3, ease - 0.2)
    return { ...card, ease, interval, reps, lapses, due: now + 10 * 60_000 }
  }
  reps += 1
  if (grade === 'hard') ease = Math.max(1.3, ease - 0.15)
  if (grade === 'easy') ease = ease + 0.15
  if (reps === 1) interval = grade === 'easy' ? 3 : 1
  else if (reps === 2) interval = grade === 'hard' ? 2 : grade === 'easy' ? 7 : 4
  else interval = Math.round(interval * (grade === 'hard' ? 1.2 : grade === 'easy' ? ease * 1.3 : ease))
  interval = Math.min(interval, 180)
  return { ...card, ease, interval, reps, lapses, due: now + interval * DAY }
}

/** Build the cards for a story's key beats. Keeps scheduling for beats that already exist. */
export function cardsForStory(story: Story, existing: Card[], now = Date.now()): Card[] {
  const beats: { beat: Card['beat']; front: string; back: string }[] = []
  const hook = story.zoom?.hook || firstSentenceOf(story.action)
  if (hook) beats.push({ beat: 'hook', front: `What's your one-line hook for "${story.title}"?`, back: hook })
  const action = firstSentenceOf(story.action)
  if (action)
    beats.push({ beat: 'action', front: `"${story.title}": what was the key thing YOU did?`, back: action })
  const num = story.proof.find((p) => p.kind === 'number')?.text || (/\d/.test(story.result) ? story.result : '')
  if (num) beats.push({ beat: 'number', front: `"${story.title}": what's the number that proves it?`, back: num })
  if (story.zoom?.askBack)
    beats.push({ beat: 'askBack', front: `After telling "${story.title}", what could you ask them back?`, back: story.zoom.askBack })

  return beats.map((b) => {
    const prev = existing.find((c) => c.storyId === story.id && c.beat === b.beat)
    if (prev) return { ...prev, front: b.front, back: b.back }
    return {
      id: `${story.id}:${b.beat}`,
      storyId: story.id,
      beat: b.beat,
      front: b.front,
      back: b.back,
      ease: 2.5,
      interval: 0,
      reps: 0,
      lapses: 0,
      due: now,
    }
  })
}
