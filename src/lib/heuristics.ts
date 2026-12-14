// Offline fallbacks: everything Lore's AI does has a rules-based version here,
// so the app is fully usable without an API key or connection.
import { COMPETENCIES, competencyLabel } from './competencies'
import { hasNumber, storyBasis, wordCount } from './lint'
import { modeOf } from './modes'
import type {
  Fact,
  FactKind,
  FollowUp,
  Portrait,
  PrepSheet,
  Profile,
  Story,
  ZoomLevels,
} from './types'

export interface FactDraft {
  kind: FactKind
  text: string
  evidence?: string
}
export interface StoryDraft {
  title: string
  situation: string
  task: string
  action: string
  result: string
  competencies: string[]
  proof: { kind: 'number' | 'kudos' | 'link'; text: string }[]
  when?: string
  pride?: number
}

const clean = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:-]+|[\s,;:.!?-]+$/g, '')
    .trim()

const capitalise = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)
/** Lowercase the first letter for mid-sentence use, but leave acronyms and names (SWE, React) alone. */
export const lc = (s: string) => (/^[A-Z][a-z]/.test(s) && !/^(I|React|Python|Java|Google|Microsoft|Amazon)\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s)

const PATTERNS: { kind: FactKind; re: RegExp; group: number; prefix?: string }[] = [
  { kind: 'like', re: /\bi (?:really |absolutely |kind of |kinda )?(?:love|like|enjoy|adore|am into|'m into|’m into)\s+([^.!?;\n]{2,80})/gi, group: 1 },
  { kind: 'dislike', re: /\bi (?:really |absolutely |kind of |kinda )?(?:hate|dislike|can'?t stand|can’t stand|don'?t like|don’t like|do not like|am not a fan of)\s+([^.!?;\n]{2,80})/gi, group: 1 },
  { kind: 'value', re: /\bi (?:really |deeply )?(?:value|care (?:a lot |deeply )?about|believe in)\s+([^.!?;\n]{2,80})/gi, group: 1 },
  { kind: 'goal', re: /\b(?:i want to|i'd love to|i’d love to|i'd like to|i’d like to|my goal is to|i'm trying to|i’m trying to|i hope to|i plan to|i'm aiming to|i’m aiming to|i'm working toward|i’m working toward)\s+([^.!?;\n]{2,100})/gi, group: 1 },
  { kind: 'skill', re: /\bi(?:'m| am|’m) (?:pretty |really |very |quite )?(?:good|great|decent|strong|solid) at\s+([^.!?;\n]{2,80})/gi, group: 1 },
  { kind: 'proud', re: /\b(?:i(?:'m| am|’m) (?:really |so |quite )?proud (?:of|that)|proudest (?:moment|thing) (?:was|is))\s+([^.!?\n]{2,140})/gi, group: 1 },
  { kind: 'quirk', re: /\b(?:fun fact[:,]?|weirdly,?|oddly,?|i secretly|i collect)\s+([^.!?\n]{2,100})/gi, group: 1 },
]

const TRAIT_WORDS = [
  'curious', 'patient', 'introvert', 'introverted', 'extrovert', 'extroverted', 'perfectionist', 'night owl',
  'morning person', 'organized', 'organised', 'competitive', 'calm', 'stubborn', 'optimistic', 'detail-oriented',
  'analytical', 'creative', 'shy', 'outgoing', 'impatient', 'empathetic', 'logical', 'driven', 'chill',
  'ambitious', 'methodical', 'spontaneous', 'loyal', 'direct', 'easygoing', 'independent', 'resourceful',
]
const TRAIT_RE = new RegExp(
  `\\bi(?:'m| am|’m) (?:a |an )?(?:pretty |very |quite |really |kind of |kinda |super |bit of an? |bit )?(${TRAIT_WORDS.join('|')})\\b`,
  'gi',
)

export function extractFacts(text: string): FactDraft[] {
  const out: FactDraft[] = []
  const seen = new Set<string>()
  const push = (kind: FactKind, raw: string, evidence: string) => {
    let t = clean(raw)
      .replace(/\b(but|because|and then|so)\b.*$/i, '')
      .replace(/,?\s+and\s+(i|i'm|i am|my|me)\b.*$/i, '') // "honesty and I am a night owl" is two facts
      .trim()
    if (kind === 'goal' || kind === 'proud') t = capitalise(t)
    if (!t || wordCount(t) > 18) return
    const key = `${kind}:${t.toLowerCase()}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({ kind, text: capitalise(t), evidence: clean(evidence).slice(0, 160) })
  }
  for (const p of PATTERNS) {
    for (const m of text.matchAll(p.re)) push(p.kind, m[p.group], m[0])
  }
  for (const m of text.matchAll(TRAIT_RE)) push('trait', m[1], m[0])
  return out
}

const PAST_ACTION =
  /\b(i|we) (?:finally |just |actually |eventually |then )?(fixed|built|shipped|launched|led|wrote|made|created|designed|organi[sz]ed|solved|debugged|refactored|migrated|automated|presented|won|finished|delivered|set up|started|helped|mentored|convinced|negotiated|figured out|implemented|reduced|improved|cut|saved|redesigned|rewrote|deployed|handled|managed|ran|taught|learned|got|passed|completed|raised|grew|trained|failed|broke|missed|messed up)\b/i

export function looksLikeStory(text: string): boolean {
  return wordCount(text) >= 6 && PAST_ACTION.test(text)
}

export function guessCompetencies(text: string, max = 3): string[] {
  const lower = text.toLowerCase()
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return COMPETENCIES.map((c) => ({
    id: c.id,
    n: c.cues.filter((cue) => (/^\w/.test(cue) ? new RegExp(`\\b${esc(cue)}`, 'i').test(lower) : lower.includes(cue))).length,
  }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, max)
    .map((x) => x.id)
}

const sentences = (t: string) =>
  t
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)

export function draftStoryFromText(text: string): StoryDraft | null {
  if (!looksLikeStory(text)) return null
  const ss = sentences(text)
  const resultIdx = ss.findIndex(
    (s, i) => i > 0 && (hasNumber(s) || /\b(so|which|result|ended up|now|afterwards|as a result)\b/i.test(s)),
  )
  const actionSentences = ss.filter((s, i) => i !== resultIdx && PAST_ACTION.test(s))
  const contextSentences = ss.filter((s, i) => i !== resultIdx && !PAST_ACTION.test(s) && extractFacts(s).length === 0)
  const first = actionSentences[0] ?? ss[0]
  const m = first.match(PAST_ACTION)
  const title = capitalise(
    clean(first.slice(m?.index ?? 0).replace(/^(i|we) /i, ''))
      .split(/[,;]| because | so | and then /i)[0]
      .replace(/\s+(today|yesterday|tonight|this (morning|afternoon|evening|week)|last (night|week))$/i, '')
      .replace(/^(.{0,70})\s.*$/s, (m: string, head: string) => (m.length > 72 ? head : m)),
  )
  const numberProof = (text.match(/[^.!?]*\d[\d,.]*\s*(%|x|×|hours?|users?|ms|minutes?|days?)[^.!?]*/i) ?? [])[0]
  return {
    title: title || 'Untitled story',
    situation: contextSentences.slice(0, 2).join(' '),
    task: '',
    action: actionSentences.join(' ') || text,
    result: resultIdx >= 0 ? ss[resultIdx] : '',
    competencies: guessCompetencies(text),
    proof: numberProof ? [{ kind: 'number', text: clean(numberProof) }] : [],
  }
}

/* ------------------------------ Biographer ------------------------------ */

const OPENERS = ['Love that.', 'Okay, noted.', 'Got it.', 'Nice.', 'That tracks.', 'Ooh, good one.', 'Mm, I like that.']

const GENERIC_QUESTIONS = [
  'What did your week actually look like? Walk me through a highlight.',
  'What is something you have been figuring out lately?',
  'Who have you been working with, and what is it like?',
  'What is a small thing you did recently that you would happily do again?',
  'What is something you are looking forward to?',
  'When did you last lose track of time doing something?',
]

const STORY_Q = /(your part|turn out|put a number|trickiest|what did you (actually )?do|changed afterwards|how did you decide|about "|story)/i

function nextStoryQuestion(d: StoryDraft): string | null {
  if (/\bwe\b/i.test(d.action) && !/\bi\b/i.test(d.action)) return 'What was your part in that, specifically?'
  if (!d.result.trim()) return 'How did it turn out? What changed afterwards?'
  if (!hasNumber(d.result) && !d.proof.length) return 'Can you put a number on that? Time saved, people helped, anything countable.'
  if (wordCount(d.action) < 30) return 'What was the trickiest moment, and how did you decide what to do?'
  return null
}

/** Fold a follow-up answer into an existing draft: numbers and outcomes go to Result, "I did" goes to Action. */
export function mergeAnswer(d: StoryDraft, text: string): StoryDraft {
  const out = { ...d, proof: [...d.proof] }
  for (const sent of sentences(text)) {
    const isResult = hasNumber(sent) || /\b(result|ended up|turned out|now|afterwards|which meant|so that|dropped|went up|went down|saved|cut|reduced|increased|improved|loved it|thanked)\b/i.test(sent)
    if (isResult) out.result = [out.result, sent].filter(Boolean).join(' ')
    else out.action = [out.action, sent].filter(Boolean).join(' ')
    const num = sent.match(/[^,;]*\d[\d,.]*\s*(%|x|×|hours?|users?|ms|minutes?|days?|people|clinics?)[^,;.]*/i)
    if (num) out.proof.push({ kind: 'number', text: clean(num[0]) })
  }
  out.competencies = [...new Set([...out.competencies, ...guessCompetencies(text)])]
  return out
}

export function offlineBiographer(
  userText: string,
  turn: number,
  ctx: { draft?: StoryDraft | null; lastQuestion?: string } = {},
): { reply: string; facts: FactDraft[]; story: { op: 'new' | 'update'; draft: StoryDraft } | null } {
  const facts = extractFacts(userText)
  const opener = OPENERS[turn % OPENERS.length]
  // A message that is mostly self-description ("I hate X. I value Y.") is a change of topic, not an answer.
  const sentenceCount = Math.max(1, sentences(userText).length)
  const mostlyFacts = facts.length / sentenceCount >= 0.6 && !hasNumber(userText)
  const changesTopic = /^(also|anyway|oh,? and|btw|by the way|unrelated|different topic|something else)\b/i.test(userText.trim())
  const continuing =
    !!ctx.draft && !!ctx.lastQuestion && STORY_Q.test(ctx.lastQuestion) && wordCount(userText) >= 2 && !mostlyFacts && !changesTopic
  let story: { op: 'new' | 'update'; draft: StoryDraft } | null = null
  if (continuing) story = { op: 'update', draft: mergeAnswer(ctx.draft!, userText) }
  else {
    const d = draftStoryFromText(userText)
    if (d) story = { op: 'new', draft: d }
  }
  let question: string
  if (story) {
    question =
      nextStoryQuestion(story.draft) ??
      'This one is taking shape nicely. What else happened this week that you would tell a friend about?'
  } else if (facts.length) {
    const f = facts[0]
    question =
      f.kind === 'like'
        ? `What is it about ${lc(f.text)} that gets you?`
        : f.kind === 'dislike'
          ? `Ha. What is it about ${lc(f.text)} that bugs you?`
          : f.kind === 'goal'
            ? 'What is the next small step toward that?'
            : f.kind === 'value'
              ? 'When was a time you acted on that, even when it was inconvenient?'
              : f.kind === 'proud'
                ? 'Tell me the story. What did you actually do?'
                : 'Where does that show up in your day-to-day?'
  } else {
    question = GENERIC_QUESTIONS[turn % GENERIC_QUESTIONS.length]
  }
  const about = facts.length === 1 ? 'saved something about you' : `saved ${facts.length} things about you`
  const receipt = story
    ? story.op === 'update'
      ? `Added that to the story${facts.length ? ` and ${about}` : ''}.`
      : `I started a story draft${facts.length ? ` and ${about}` : ' from that'}.`
    : facts.length
      ? `Saved ${facts.length === 1 ? 'that' : 'those'} to your profile.`
      : ''
  return { reply: [opener, receipt, question].filter(Boolean).join(' '), facts, story }
}

/* ------------------------------ Zoom levels ----------------------------- */

const firstSentence = (t: string) => sentences(t)[0] ?? ''
const trimWords = (t: string, n: number) => {
  const w = t.split(/\s+/)
  return w.length <= n ? t : w.slice(0, n).join(' ').replace(/[,;:]$/, '') + '…'
}

export const ASK_BACKS: Record<string, string> = {
  technical: 'What is the gnarliest problem you have had to debug?',
  leadership: 'Who is someone who made you better at your job?',
  teamwork: 'What makes a team click for you?',
  conflict: 'How does your team usually handle disagreements?',
  failure: 'What is something that went sideways for you that you learned a lot from?',
  ambiguity: 'How do you usually get unstuck when nothing is clear?',
  initiative: 'What is something you started just because you wanted it to exist?',
  impact: 'What is the work you are proudest of?',
  growth: 'What is something you have gotten better at recently?',
  communication: 'What is the best explanation of something you have ever heard?',
  customer: 'What is the best feedback you have gotten from a user or customer?',
  pressure: 'How do you decide what to drop when everything is urgent?',
  resilience: 'What got you through your toughest stretch?',
}

export function offlineZoom(story: Story): ZoomLevels {
  const actionSentences = sentences(story.action)
  // Lead with a sentence where the user owns the action, and drop 'today' style time words.
  const act = (actionSentences.find((x) => /\bI\b/.test(x)) ?? actionSentences[0] ?? '')
    .replace(/^(so |then |and )/i, '')
    .replace(/\s+(today|yesterday|tonight)(?=[.!?]?$)/i, '')
  const res = firstSentence(story.result)
  const hook = trimWords([act, res].filter(Boolean).join(' '), 28)
  const short = trimWords(
    [firstSentence(story.situation), act, sentences(story.action)[1] ?? '', res].filter(Boolean).join(' '),
    75,
  )
  const proofNotInStory = story.proof.filter((p) => !story.result.includes(p.text) && !story.action.includes(p.text))
  const interview = [
    [story.situation, story.task && `I was responsible for ${lc(story.task.replace(/^(to |my job was to |i had to |i was responsible for )/i, ''))}`]
      .filter(Boolean)
      .map((x) => x.replace(/\.?$/, '.'))
      .join(' '),
    story.action,
    story.result && `In the end, ${lc(story.result)}`,
    proofNotInStory.length ? `And the proof: ${proofNotInStory.map((p) => p.text).join('; ')}.` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
  const followUps: FollowUp[] = [
    { q: 'What would you do differently next time?', a: 'Name one concrete change, and why.' },
    { q: 'What was the hardest part?', a: 'Pick the decision point, not the workload.' },
    { q: 'How did you know it worked?', a: story.proof[0]?.text ?? 'Point to a number, a person’s reaction, or a check you ran.' },
    { q: 'What did you learn about yourself?', a: 'Keep it honest and short.' },
  ]
  const c = story.competencies[0]
  return {
    hook,
    short,
    interview,
    followUps,
    askBack: (c && ASK_BACKS[c]) || 'What about you? Anything like that happen to you recently?',
    generatedAt: Date.now(),
    basis: storyBasis(story),
    by: 'rules',
  }
}

/* ------------------------------- Portrait ------------------------------- */

const ARCHETYPES: { ids: string[]; name: string }[] = [
  { ids: ['technical', 'initiative'], name: 'The Builder' },
  { ids: ['technical', 'impact'], name: 'The Optimizer' },
  { ids: ['technical', 'ambiguity'], name: 'The Pathfinder' },
  { ids: ['leadership', 'teamwork'], name: 'The Catalyst' },
  { ids: ['failure', 'resilience'], name: 'The Comeback' },
  { ids: ['growth', 'resilience'], name: 'The Apprentice-Turned-Pro' },
  { ids: ['communication', 'customer'], name: 'The Translator' },
  { ids: ['conflict', 'teamwork'], name: 'The Bridge' },
  { ids: ['pressure', 'impact'], name: 'The Closer' },
  { ids: ['initiative'], name: 'The Self-Starter' },
  { ids: ['technical'], name: 'The Problem-Solver' },
  { ids: ['leadership'], name: 'The Rallier' },
  { ids: ['growth'], name: 'The Learner' },
  { ids: ['communication'], name: 'The Storyteller' },
]

export function topCompetencies(stories: Story[]): { id: string; n: number; stories: string[] }[] {
  const map = new Map<string, { n: number; stories: string[] }>()
  for (const s of stories) {
    for (const c of s.competencies) {
      const e = map.get(c) ?? { n: 0, stories: [] }
      e.n += 1 + (s.pride ?? 3) / 5
      e.stories.push(s.id)
      map.set(c, e)
    }
  }
  return [...map.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.n - a.n)
}

export function offlinePortrait(profile: Profile, facts: Fact[], stories: Story[]): Portrait {
  const top = topCompetencies(stories)
  const topIds = top.slice(0, 2).map((t) => t.id)
  const arch =
    ARCHETYPES.find((a) => a.ids.every((id) => topIds.includes(id))) ??
    ARCHETYPES.find((a) => a.ids.length === 1 && a.ids[0] === topIds[0]) ??
    { name: stories.length ? 'The Explorer' : 'The Unwritten' }
  const by = (k: FactKind) => facts.filter((f) => f.kind === k).map((f) => f.text)
  const values = by('value')
  const goals = by('goal')
  const proud = [...stories].sort((a, b) => b.pride * b.impact - a.pride * a.impact)[0]
  const stage = profile.stage || 'Someone building their story'
  const headline = [
    stage,
    topIds.length ? `who ${topIds.map((id) => competencyLabel(id).toLowerCase()).join(' and ')} stories keep showing up in` : '',
  ]
    .filter(Boolean)
    .join(' ')
    .replace(/ who (.+) stories keep showing up in$/, ', strongest in $1')
  const parts: string[] = []
  parts.push(
    `${profile.name || 'You'} ${profile.stage ? `is a ${lc(profile.stage)}` : 'is early in writing this story'}${values.length ? ` who cares about ${lc(values.slice(0, 2).join(' and '))}` : ''}.`,
  )
  if (proud)
    parts.push(
      `A defining moment so far: ${lc(proud.title)}.${proud.result ? ` ${capitalise(firstSentence(proud.result).replace(/\.$/, ''))}.` : ''} That came from choices they made, not luck.`,
    )
  const growthStory = stories.find((s) => s.competencies.some((c) => ['failure', 'resilience', 'growth'].includes(c)))
  if (growthStory) parts.push(`They have come through setbacks too, like ${lc(growthStory.title)}, and changed how they work because of it.`)
  if (goals.length || profile.aim)
    parts.push(`Right now they are working toward ${lc((profile.aim || goals[0]).replace(/\.$/, ''))}.`)
  if (stories.length < 3)
    parts.push('Most of this story is still unwritten. Every capture adds a page.')
  return {
    archetype: arch.name,
    headline: capitalise(headline),
    lifeStory: parts.join(' '),
    strengths: top.slice(0, 5).map((t) => ({ name: competencyLabel(t.id), evidence: t.stories })),
    by: 'rules',
    at: Date.now(),
    basis: String(stories.length + facts.length),
  }
}

/* --------------------------------- Prep --------------------------------- */

const JD_HINTS: Record<string, string[]> = {
  technical: ['scal', 'distributed', 'performance', 'architecture', 'system', 'backend', 'frontend', 'api', 'algorithm', 'typescript', 'python', 'java', 'react', 'cloud', 'debug'],
  ownership: [],
  initiative: ['ownership', 'own ', 'self-starter', 'proactive', 'initiative', 'bias for action', 'autonom'],
  teamwork: ['collaborat', 'cross-functional', 'team player', 'partner', 'pair'],
  leadership: ['lead', 'mentor', 'influence', 'drive'],
  ambiguity: ['ambigu', 'fast-paced', 'startup', 'changing', 'undefined', 'zero to one', '0 to 1'],
  communication: ['communicat', 'written', 'present', 'stakeholder', 'document'],
  customer: ['customer', 'user', 'client', 'empathy', 'product sense'],
  growth: ['learn', 'growth', 'feedback', 'curious', 'curiosity'],
  impact: ['impact', 'metric', 'results', 'deliver', 'outcome'],
  pressure: ['deadline', 'prioriti', 'fast-paced', 'on-call', 'urgent'],
  conflict: ['disagree', 'challenge', 'push back', 'debate'],
  failure: ['mistake', 'fail', 'resilien'],
  resilience: ['resilien', 'grit', 'persever'],
}

const VALUE_WORDS = [
  'ownership', 'customer obsession', 'craft', 'quality', 'speed', 'integrity', 'transparency', 'inclusion', 'diversity',
  'curiosity', 'humility', 'impact', 'collaboration', 'excellence', 'innovation', 'bias for action', 'kindness', 'trust',
  'accountability', 'simplicity', 'learning',
]

export function analyseJD(jd: string) {
  const lower = jd.toLowerCase()
  const scores = Object.entries(JD_HINTS)
    .map(([id, cues]) => ({ id, n: cues.reduce((acc, c) => acc + (lower.split(c).length - 1), 0) }))
    .filter((x) => x.n > 0 && x.id !== 'ownership')
    .sort((a, b) => b.n - a.n)
  const competencies = scores.slice(0, 6).map((s) => s.id)
  for (const must of ['failure', 'conflict']) if (!competencies.includes(must) && competencies.length < 7) competencies.push(must)
  const values = VALUE_WORDS.filter((v) => lower.includes(v)).slice(0, 5)
  const roleMatch = jd.match(/(?:^|\n)\s*((?:senior |junior |staff |lead |principal )?(?:software|frontend|front-end|backend|back-end|full[- ]?stack|data|ml|machine learning|mobile|ios|android|platform|devops|site reliability|product|qa|test)[^\n,|]{0,40}(?:engineer|developer|scientist|manager|designer|analyst))/i)
  const companyMatch = jd.match(/\b(?:at|join)\s+([A-Z][\w&-]+(?: [A-Z][\w&-]+)?)/)
  return {
    competencies,
    values,
    role: roleMatch ? capitalise(clean(roleMatch[1])) : '',
    company: companyMatch ? clean(companyMatch[1]) : '',
  }
}

export function storyStrength(s: Story) {
  return (s.coach?.overall ?? 50) / 100 + s.pride / 5 + s.impact / 5
}

export function offlinePrep(jd: string, stories: Story[]): Omit<PrepSheet, 'id' | 'createdAt' | 'jd'> {
  const { competencies, values, role, company } = analyseJD(jd)
  const used = new Set<string>()
  const picks: PrepSheet['picks'] = []
  const gaps: string[] = []
  for (const c of competencies) {
    const best = stories
      .filter((s) => s.competencies.includes(c) && !used.has(s.id))
      .sort((a, b) => storyStrength(b) - storyStrength(a))[0]
    if (best) {
      used.add(best.id)
      picks.push({
        storyId: best.id,
        angle: `Use it to show ${competencyLabel(c).toLowerCase()}.`,
        why: `The role leans on ${competencyLabel(c).toLowerCase()}, and this is your strongest story tagged with it.`,
      })
    } else gaps.push(`No ${competencyLabel(c).toLowerCase()} story yet. ${COMPETENCIES.find((x) => x.id === c)?.questions[0] ?? ''}`)
    if (picks.length >= 6) break
  }
  return {
    role,
    company,
    competencies,
    values,
    picks,
    gaps,
    askThem: [
      'What does success look like in the first 90 days?',
      'What is the hardest problem the team is facing right now?',
      'How does the team handle disagreements about technical direction?',
      'What do the best people on this team do differently?',
      'How do you give feedback to new grads, and how often?',
    ],
    pitch: '',
    by: 'rules',
  }
}

/* --------------------------------- Intro -------------------------------- */

export function offlineIntro(modeId: string, profile: Profile, facts: Fact[], stories: Story[]) {
  const mode = modeOf(modeId)
  const by = (k: FactKind) => facts.filter((f) => f.kind === k).map((f) => f.text)
  const best = [...stories]
    .filter((s) => s.modes.includes(mode.id) || s.competencies.some((c) => mode.competencies.includes(c)))
    .sort((a, b) => storyStrength(b) - storyStrength(a))[0]
  const name = profile.name || 'I'
  let intro = ''
  switch (mode.id) {
    case 'career':
      intro = `I'm ${name}${profile.stage ? `, a ${lc(profile.stage)}` : ''}. ${by('skill')[0] ? `I'm strongest at ${lc(by('skill')[0])}. ` : ''}${best ? `Recently I ${lc(best.title)}. ` : ''}${profile.aim ? `Next, I'm looking for ${lc(profile.aim)}.` : ''}`
      break
    case 'lockedin':
      intro = `You're working toward ${lc(profile.aim || by('goal')[0] || 'something that matters to you')}. ${best ? `You already ${lc(best.title)}. ` : ''}Do the next small thing.`
      break
    default:
      intro = `I'm ${name}. ${by('like')[0] ? `Lately I'm really into ${lc(by('like')[0])}. ` : ''}${by('quirk')[0] ? `Fun fact: ${lc(by('quirk')[0])}. ` : ''}${profile.stage && mode.id !== 'romantic' ? `By day I'm a ${lc(profile.stage)}.` : ''}`
  }
  return { intro: intro.trim(), starters: mode.starters }
}
