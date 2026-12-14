// Daily reflection prompts. Each one is grounded in a principle (see research.ts).
// One shows per day on the home screen, rotating deterministically so it feels intentional.

export interface ReflectionPrompt {
  id: string
  text: string
  hint: string
  principle: string
  /** Only shown on a particular weekday (0 = Sunday) */
  weekday?: number
}

export const REFLECTION_PROMPTS: ReflectionPrompt[] = [
  { id: 'handled-well', text: "What's one small thing you handled well today?", hint: 'Tiny counts. A tricky email, a bug, a hard conversation.', principle: 'small-wins' },
  { id: 'three-good', text: 'What went well today, and why did it go well?', hint: 'Name your part in it.', principle: 'three-good-things' },
  { id: 'learned', text: 'What did you figure out today that you did not know yesterday?', hint: 'A tool, a person, a fact about yourself.', principle: 'small-wins' },
  { id: 'helped', text: 'Who did you help recently, and what did you actually do?', hint: 'This is how teamwork stories start.', principle: 'small-wins' },
  { id: 'friend-view', text: 'Think of a hard moment this week. How would a friend watching describe what you did?', hint: 'Use "they" instead of "I". It helps you see it clearly.', principle: 'self-distancing' },
  { id: 'redemption', text: 'What is something that went wrong that eventually led somewhere good?', hint: 'The turn is the story.', principle: 'narrative-identity' },
  { id: 'energy', text: 'What gave you energy today, and what drained it?', hint: 'Likes and dislikes are how your profile learns you.', principle: 'small-wins' },
  { id: 'proud-of', text: 'What are you quietly proud of that nobody has asked you about?', hint: 'Say it plainly. No disclaimers.', principle: 'humblebrag' },
  { id: 'number', text: 'Did anything you did this week change a number? Time saved, users, grades, anything.', hint: 'Numbers make stories land.', principle: 'evidence' },
  { id: 'kudos', text: 'Has anyone thanked or complimented you recently? What did they say?', hint: 'Kudos is proof. Save the exact words.', principle: 'evidence' },
  { id: 'disagree', text: 'When did you last disagree with someone? How did you handle it?', hint: 'Conflict stories are rare and valuable.', principle: 'beautiful-mess' },
  { id: 'value', text: 'What is a value you acted on today, even in a small way?', hint: 'Honesty, craft, kindness, curiosity…', principle: 'values-affirmation' },
  { id: 'best-self', text: 'Imagine it is two years from now and things went really well. What does a normal day look like?', hint: 'Be specific. This feeds your "where I\'m heading".', principle: 'best-possible-self', weekday: 0 },
  { id: 'fresh-week', text: 'New week. What is the one thing that would make it a win?', hint: 'Fresh starts are a good time to commit.', principle: 'fresh-start', weekday: 1 },
  { id: 'quirk', text: 'What is something about you that surprises people?', hint: 'Quirks make you memorable in social settings.', principle: 'heros-journey' },
  { id: 'turning-point', text: 'What is a turning point that got you to where you are now?', hint: 'A class, a person, a failure, a lucky break.', principle: 'heros-journey' },
]

export const dayKey = (d = new Date()) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function promptForDay(d = new Date(), skip = 0): ReflectionPrompt {
  const weekdaySpecial = REFLECTION_PROMPTS.find((p) => p.weekday === d.getDay())
  if (weekdaySpecial && skip === 0) return weekdaySpecial
  const pool = REFLECTION_PROMPTS.filter((p) => p.weekday === undefined)
  const epochDay = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000)
  return pool[(epochDay + skip) % pool.length]
}
