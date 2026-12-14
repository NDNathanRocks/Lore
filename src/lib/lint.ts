// Rules-based STAR coach. Runs instantly, offline, on every edit.
// The AI coach builds on top of this; these checks are the shared, deterministic floor.
import type { CoachCheck, CoachReport, Story } from './types'

export const wordCount = (s = '') => (s.trim().match(/[\p{L}\p{N}'’%$.-]+/gu) ?? []).length

export function hash(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

export const storyBasis = (s: Pick<Story, 'situation' | 'task' | 'action' | 'result'>) =>
  hash([s.situation, s.task, s.action, s.result].join('\u0001'))

const I_RE = /\b(i|i'm|i’m|i've|i’ve|i'd|i’d|i'll|me|my|myself)\b/gi
const WE_RE = /\b(we|we're|we’re|we've|we’ve|our|ours|us|the team)\b/gi
const NUMBER_RE =
  /(\d[\d,.]*\s*(%|x|×|k|m|ms|s|sec|seconds|min|minutes|hours?|hrs?|days?|weeks?|users?|people|customers|\$)?|\$\s?\d|\b(doubled|tripled|halved|half|twice|zero|one|two|three|four|five|ten|hundred|thousand)\b)/i
const HUMBLEBRAG_RE =
  /(so bad at (this|that)|can'?t believe (they|i|anyone)|humbled|#?blessed|just got lucky|i guess i'?m|not a big deal but|somehow (i|managed)|accidentally (won|got|became)|ugh,? (i|my) .*(award|promotion|offer)|too nice|work too hard|my (biggest )?weakness is (that )?i care)/i

export const countI = (t: string) => (t.match(I_RE) ?? []).length
export const countWe = (t: string) => (t.match(WE_RE) ?? []).length
export const hasNumber = (t: string) => NUMBER_RE.test(t)
export const isHumblebrag = (t: string) => HUMBLEBRAG_RE.test(t)

const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))

export function yearsAgo(when: string | undefined, now = new Date()): number | undefined {
  if (!when) return undefined
  const m = when.match(/^(\d{4})(?:-(\d{1,2}))?/)
  if (!m) return undefined
  const y = Number(m[1])
  const mo = m[2] ? Number(m[2]) - 1 : 6
  return (now.getTime() - new Date(y, mo, 1).getTime()) / (365.25 * 86_400_000)
}

export function lintStory(story: Story, now = new Date()): CoachCheck[] {
  const s = wordCount(story.situation)
  const t = wordCount(story.task)
  const a = wordCount(story.action)
  const r = wordCount(story.result)
  const total = s + t + a + r
  const checks: CoachCheck[] = []

  // 1. Weight on Action + Result
  const setupShare = total ? (s + t) / total : 0
  checks.push({
    id: 'brevity',
    label: 'Short setup',
    score: total === 0 ? 0 : s + t === 0 ? 0.6 : setupShare <= 0.3 ? 1 : clamp(1 - (setupShare - 0.3) / 0.4),
    note:
      total === 0
        ? 'Nothing here yet.'
        : s + t === 0
          ? 'Add one line of context (Situation) so the listener knows what was at stake.'
          : setupShare <= 0.3
          ? `Setup is ${Math.round(setupShare * 100)}% of the story. Nice and tight.`
          : `Setup is ${Math.round(setupShare * 100)}% of the story. Aim for under 30%: one line each for Situation and Task.`,
  })

  // 2. I vs we
  const iCount = countI(story.action)
  const weCount = countWe(story.action)
  checks.push({
    id: 'ownership',
    label: '"I" not "we"',
    score: iCount + weCount === 0 ? (a ? 0.4 : 0) : clamp(iCount / (iCount + weCount) / 0.75),
    note:
      iCount + weCount === 0
        ? 'Say who did what. Start Action sentences with "I…".'
        : weCount > iCount
          ? `Action says "we" ${weCount}× and "I" ${iCount}×. What was your part, specifically?`
          : `"I" ${iCount}×, "we" ${weCount}×. Your part is clear.`,
  })

  // 3. Measurable result
  const resultHasNumber = hasNumber(story.result)
  checks.push({
    id: 'result',
    label: 'Measurable result',
    score: !r ? 0 : resultHasNumber ? 1 : r >= 8 ? 0.5 : 0.3,
    note: !r
      ? 'What changed because of what you did?'
      : resultHasNumber
        ? 'Result has a number. That lands.'
        : 'Add a number: time saved, % faster, users, grade, money, anything countable.',
  })

  // 4. Evidence
  const proofCount = story.proof.length
  checks.push({
    id: 'evidence',
    label: 'Proof attached',
    score: proofCount >= 2 ? 1 : proofCount === 1 ? 0.75 : resultHasNumber ? 0.5 : 0,
    note:
      proofCount > 0
        ? `${proofCount} piece${proofCount > 1 ? 's' : ''} of proof attached.`
        : 'Attach proof: a metric, a quote from someone, a link to the PR or demo.',
  })

  // 5. Action depth
  checks.push({
    id: 'action',
    label: 'Specific action',
    score: clamp(a / 45),
    note:
      a >= 45
        ? 'Action has real detail.'
        : a === 0
          ? 'What exactly did you do? Steps, decisions, trade-offs.'
          : 'Add one or two specifics: a decision you made, a trade-off, a tool, a conversation.',
  })

  // 6. Recency
  const age = yearsAgo(story.when, now)
  checks.push({
    id: 'recency',
    label: 'Recent',
    score: age === undefined ? 0.7 : age <= 3 ? 1 : age <= 5 ? 0.6 : 0.3,
    note:
      age === undefined
        ? 'Add when it happened. Interviewers prefer the last 2–3 years.'
        : age <= 3
          ? 'Recent enough for interviews.'
          : 'Older story. Great for life story, but pick a recent one for interviews if you can.',
  })

  // 7. Journey, not humblebrag
  const all = [story.situation, story.task, story.action, story.result].join(' ')
  const hb = isHumblebrag(all)
  checks.push({
    id: 'journey',
    label: 'Direct, no humblebrag',
    score: hb ? 0.3 : 1,
    note: hb
      ? 'This reads like a humblebrag. Say the win plainly, then tell how you got there.'
      : 'Direct and honest.',
  })

  return checks
}

const WEIGHTS: Record<CoachCheck['id'], number> = {
  brevity: 1.2,
  ownership: 1.2,
  result: 1.4,
  evidence: 1,
  action: 1.2,
  recency: 0.5,
  journey: 0.8,
}

export function overallScore(checks: CoachCheck[]): number {
  let w = 0
  let sum = 0
  for (const c of checks) {
    w += WEIGHTS[c.id]
    sum += WEIGHTS[c.id] * c.score
  }
  return Math.round((sum / w) * 100)
}

export function questionsFor(story: Story, checks: CoachCheck[]): string[] {
  const q: string[] = []
  const low = (id: CoachCheck['id']) => (checks.find((c) => c.id === id)?.score ?? 1) < 0.7
  if (!story.result.trim()) q.push('How did it turn out? What was different afterwards?')
  else if (low('result')) q.push('Can you put a number on the result? Even a rough one: hours, %, people.')
  if (low('ownership')) q.push('What was the part that you, personally, did?')
  if (low('action')) q.push('What was the hardest decision you made along the way, and why that option?')
  if (low('evidence')) q.push('Did anyone say anything about it afterwards? A message, a review, a thank-you?')
  if (!story.when) q.push('Roughly when did this happen?')
  return q.slice(0, 4)
}

export function rulesCoach(story: Story, now = new Date()): CoachReport {
  const checks = lintStory(story, now)
  const tips = checks
    .filter((c) => c.score < 0.7)
    .sort((a, b) => WEIGHTS[b.id] * (1 - b.score) - WEIGHTS[a.id] * (1 - a.score))
    .map((c) => c.note)
  return {
    overall: overallScore(checks),
    checks,
    tips: tips.length ? tips : ['Strong story. Practise telling it out loud at each zoom level.'],
    questions: questionsFor(story, checks),
    by: 'rules',
    at: Date.now(),
    basis: storyBasis(story),
  }
}

/** Score free-form spoken/typed answer (mock interview) with rules. */
export function lintAnswer(answer: string) {
  const words = wordCount(answer)
  const iC = countI(answer)
  const weC = countWe(answer)
  const num = hasNumber(answer)
  const sentences = answer.split(/[.!?]+/).filter((x) => x.trim()).length
  // rough STAR presence by cue words
  const situation = /\b(when|at|during|while|last (year|summer|semester)|in my|on my)\b/i.test(answer)
  const action = /\bi (?:\w{3,}ed|built|wrote|ran|took|got|led|made|set up|drove|taught|spoke|chose|brought|caught|kept|met|went|did|won|began|grew|rewrote|found|dug|sent|told|bought|stood|thought)\b/i.test(answer)
  const result = num || /\b(result|so that|which meant|ended up|outcome|as a result|now|after that|shipped|launched|saved|reduced|increased|improved)\b/i.test(answer)
  const lengthScore = words < 60 ? words / 60 : words <= 330 ? 1 : Math.max(0.3, 1 - (words - 330) / 300)
  return {
    words,
    seconds: Math.round(words / 2.5), // ~150 wpm spoken
    iCount: iC,
    weCount: weC,
    hasNumber: num,
    sentences,
    star: { situation, action, result },
    scores: {
      star: ((situation ? 1 : 0) + (action ? 1.5 : 0) + (result ? 1.5 : 0)) / 4,
      ownership: iC + weC === 0 ? 0.3 : Math.min(1, iC / (iC + weC) / 0.75),
      length: lengthScore,
      specificity: Math.min(1, (num ? 0.6 : 0) + Math.min(0.4, sentences / 15)),
    },
  }
}
