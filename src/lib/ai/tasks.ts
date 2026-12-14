// The AI jobs Lore does. Each has a prompt, a schema and an offline fallback.
import { COMPETENCIES } from '../competencies'
import {
  analyseJD,
  extractFacts,
  draftStoryFromText,
  offlineBiographer,
  offlineIntro,
  offlinePortrait,
  offlinePrep,
  offlineZoom,
  type FactDraft,
  type StoryDraft,
} from '../heuristics'
import { lintAnswer, rulesCoach, storyBasis } from '../lint'
import { modeOf } from '../modes'
import { COACHING_RULES } from '../research'
import type { ChatMessage, CoachReport, Fact, Portrait, PrepSheet, Profile, Story, ZoomLevels } from '../types'
import { AIError, callJSON, type Turn } from './providers'
import {
  BiographerSchema,
  CoachSchema,
  ImportSchema,
  IntroSchema,
  MockSchema,
  PortraitSchema,
  PrepSchema,
  ZoomSchema,
} from './schemas'

export interface Result<T> {
  data: T
  by: 'ai' | 'rules'
  /** Set when the AI was configured but failed and we fell back */
  error?: string
}

async function withFallback<T>(profile: Profile, ai: () => Promise<T>, rules: () => T): Promise<Result<T>> {
  try {
    return { data: await ai(), by: 'ai' }
  } catch (e) {
    const err = e as AIError
    return {
      data: rules(),
      by: 'rules',
      error: err.kind === 'nokey' || profile.ai.provider === 'offline' ? undefined : err.message,
    }
  }
}

const COMPETENCY_IDS = COMPETENCIES.map((c) => c.id).join(', ')
const today = () => new Date().toISOString().slice(0, 10)

function aboutUser(profile: Profile, facts: Fact[], max = 40): string {
  const lines = [
    `Name: ${profile.name || 'unknown'}`,
    profile.stage && `Stage: ${profile.stage}`,
    profile.aim && `Working toward: ${profile.aim}`,
    `Today: ${today()}`,
  ].filter(Boolean)
  const known = facts
    .slice(-max)
    .map((f) => `- [${f.kind}] ${f.text}`)
    .join('\n')
  return `${lines.join('\n')}${known ? `\nKnown facts:\n${known}` : ''}`
}

const storyLine = (s: Story) =>
  `id=${s.id} | ${s.title} | tags: ${s.competencies.join(', ') || 'none'} | pride ${s.pride}/5 | ${s.when ?? 'date?'}\n  S: ${s.situation}\n  T: ${s.task}\n  A: ${s.action}\n  R: ${s.result}${s.proof.length ? `\n  Proof: ${s.proof.map((p) => p.text).join('; ')}` : ''}`

type LooseFact = { kind: string; text: string; evidence?: string }
type LooseStory = Omit<StoryDraft, 'proof'> & { proof: { kind: string; text: string }[] }

const normaliseFacts = (facts: LooseFact[]): FactDraft[] => {
  const kinds = ['value', 'strength', 'trait', 'like', 'dislike', 'goal', 'skill', 'proud', 'quirk', 'fact']
  return facts
    .filter((f) => f.text?.trim())
    .map((f) => ({ ...f, kind: (kinds.includes(f.kind) ? f.kind : 'fact') as FactDraft['kind'], text: f.text.trim() }))
}
const normaliseStory = (d: LooseStory): StoryDraft => ({
  ...d,
  competencies: (d.competencies ?? []).filter((c) => COMPETENCIES.some((x) => x.id === c)),
  proof: (d.proof ?? [])
    .filter((p) => p.text?.trim())
    .map((p) => ({ kind: (['number', 'kudos', 'link'].includes(p.kind) ? p.kind : 'number') as 'number' | 'kudos' | 'link', text: p.text })),
  when: d.when && /^\d{4}(-\d{2})?$/.test(d.when) ? d.when : undefined,
  pride: d.pride ? Math.max(1, Math.min(5, Math.round(d.pride))) : undefined,
})

/* ------------------------------ Biographer ------------------------------ */

const BIOGRAPHER_SYSTEM = `You are Lore's biographer: a warm, curious friend with a journalist's instincts. The user talks to you casually about their day and life. Your job:
1. Respond like a friend would: brief, genuine, specific to what they said (no generic praise, no therapy-speak, no exclamation spam). Max 2 short sentences, then ask exactly ONE good follow-up question, like a journalist would: concrete, open, easy to answer. Prefer questions that pull out what THEY did, a number or proof, how it ended, why it mattered, or how they felt.
2. Quietly extract structured facts about the user from their latest message only: values, strengths, traits, likes, dislikes, goals, skills, things they're proud of, quirks, other facts. Only extract what they actually said or clearly implied. Write facts in short natural phrases ("Debugging gnarly race conditions", not "The user likes debugging"). Skip anything already in Known facts.
3. If the message describes something they did (an event with action), produce a STAR story draft. If it continues the current draft (answers your follow-up), use op "update" and return the full improved draft merging old and new details. Otherwise op "new". If there is no story, set story to null.

${COACHING_RULES}

Competency ids: ${COMPETENCY_IDS}.
Respect boundaries: if they share something heavy, be kind and human, do not push for story material, and gently mention it is okay to just talk. You are not a therapist; if they mention self-harm or crisis, encourage reaching out to someone they trust or local emergency services.`

export async function biographerTurn(
  profile: Profile,
  facts: Fact[],
  history: ChatMessage[],
  userText: string,
  currentDraft: Story | null,
): Promise<Result<{ reply: string; facts: FactDraft[]; story: { op: 'new' | 'update'; draft: StoryDraft } | null }>> {
  const turns: Turn[] = history.slice(-14).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', text: m.text }))
  // Providers want the conversation to start with the user.
  while (turns.length && turns[0].role === 'assistant') turns.shift()
  turns.push({ role: 'user', text: userText })
  const system = `${BIOGRAPHER_SYSTEM}\n\n--- About the user ---\n${aboutUser(profile, facts)}${
    currentDraft ? `\n\n--- Current draft story (update this if the user is continuing it) ---\n${storyLine(currentDraft)}` : ''
  }`
  return withFallback(
    profile,
    async () => {
      const out = await callJSON(profile.ai, { system, turns, schema: BiographerSchema, temperature: 0.7 })
      const story = out.story?.draft
        ? { op: (out.story.op === 'update' && currentDraft ? 'update' : 'new') as 'new' | 'update', draft: normaliseStory(out.story.draft) }
        : null
      return { reply: out.reply, facts: normaliseFacts(out.facts), story }
    },
    () => {
      const lastQuestion = [...history].reverse().find((m) => m.role === 'biographer')?.text
      return offlineBiographer(userText, history.length, { draft: currentDraft, lastQuestion })
    },
  )
}

/* -------------------------------- Import -------------------------------- */

export async function importText(profile: Profile, facts: Fact[], text: string, kind: string) {
  const system = `You turn documents (resumes, LinkedIn About sections, performance reviews, cover letters, notes) into a personal story bank.
Extract:
- facts: skills, values, strengths, traits, goals, things they're proud of. Short phrases.
- stories: every concrete accomplishment or experience as a STAR draft. One bullet can be one story. Keep Situation and Task to one line. Write Action in first person "I". Keep numbers exactly as given; NEVER invent numbers or details. If a detail is missing, leave the field short rather than making it up. Add proof entries for numbers, quotes or praise (performance reviews often contain kudos: quote them).
Document type: ${kind}.
${COACHING_RULES}
Competency ids: ${COMPETENCY_IDS}.
--- About the user ---
${aboutUser(profile, facts, 25)}`
  return withFallback(
    profile,
    async () => {
      const out = await callJSON(profile.ai, {
        system,
        turns: [{ role: 'user', text: text.slice(0, 30_000) }],
        schema: ImportSchema,
        temperature: 0.3,
        maxTokens: 8192,
      })
      return { facts: normaliseFacts(out.facts), stories: out.stories.map(normaliseStory) }
    },
    () => {
      const chunks = text
        .split(/\n\s*[-•*▪●◦]\s*|\n{2,}|\n(?=\s*[A-Z])/)
        .map((c) => c.trim().replace(/^[-•*▪●◦]\s*/, ''))
        .filter((c) => c.length > 20)
      const stories = chunks
        .map((c) => draftStoryFromText(/^(i|we)\b/i.test(c) ? c : `I ${c.charAt(0).toLowerCase()}${c.slice(1)}`))
        .filter((s): s is StoryDraft => !!s)
      return { facts: extractFacts(text), stories }
    },
  )
}

/* --------------------------------- Coach -------------------------------- */

export async function coachStory(profile: Profile, story: Story): Promise<Result<CoachReport>> {
  const rules = rulesCoach(story)
  const system = `You are Lore's story coach. Review the user's STAR story for use in interviews and conversations.
${COACHING_RULES}
The automatic checks already found:
${rules.checks.map((c) => `- ${c.label}: ${Math.round(c.score * 100)}% (${c.note})`).join('\n')}
Be specific to THIS story, kind and direct. Tips should say exactly what to change. The rewrite must use only facts present in the story: tighten setup, convert "we" to "I" where the user's own actions are clear, move detail into Action and Result. If a number is missing, write [number?] as a placeholder rather than inventing one.`
  return withFallback(
    profile,
    async () => {
      const out = await callJSON(profile.ai, {
        system,
        turns: [{ role: 'user', text: storyLine(story) }],
        schema: CoachSchema,
        temperature: 0.4,
      })
      return {
        ...rules,
        overall: Math.round((rules.overall + Math.max(0, Math.min(100, out.score))) / 2),
        tips: out.tips.length ? out.tips : rules.tips,
        questions: out.questions.length ? out.questions : rules.questions,
        rewrite: out.rewrite ?? undefined,
        by: 'ai' as const,
      }
    },
    () => rules,
  )
}

/* ------------------------------ Zoom levels ----------------------------- */

export async function zoomStory(profile: Profile, story: Story): Promise<Result<ZoomLevels>> {
  const modes = story.modes.map((m) => modeOf(m).label).join(', ') || 'Career'
  const system = `You write spoken versions of a user's story at four zoom levels, in their voice (first person), natural and conversational, never salesy. Settings this story is used in: ${modes}.
- hook: ~10 seconds, max 30 words. The interesting core, makes people want to ask more.
- short: ~30 seconds (60-80 words). For networking.
- interview: ~2 minutes (220-300 words). STAR shape, one line each of Situation and Task, the rest on Action (what I did, decisions, trade-offs) and Result (numbers, proof). Use paragraph breaks.
- followUps: 4 likely follow-up questions an interviewer would ask, with a brief honest answer drawn ONLY from the story; if unknown, give guidance on what to say in brackets.
- askBack: a natural question to turn it back to the other person.
${COACHING_RULES}`
  return withFallback(
    profile,
    async () => {
      const out = await callJSON(profile.ai, {
        system,
        turns: [{ role: 'user', text: storyLine(story) }],
        schema: ZoomSchema,
        temperature: 0.6,
      })
      return { ...out, followUps: out.followUps.slice(0, 6), generatedAt: Date.now(), basis: storyBasis(story), by: 'ai' as const }
    },
    () => offlineZoom(story),
  )
}

/* ------------------------------- Portrait ------------------------------- */

export async function portrait(profile: Profile, facts: Fact[], stories: Story[]): Promise<Result<Portrait>> {
  const system = `You write the "character sheet" summary for a personal growth app. Based ONLY on the facts and stories below:
- archetype: "The ___" (1-3 words) that their stories genuinely earn. Playful but dignified, not cheesy.
- headline: one line, max 14 words.
- lifeStory: 90-150 words, third person using their name. Narrative identity framing: how they got here and what they're building toward, told with agency (their choices drove things) and growth (what they learned). Where there were setbacks, show honestly how they turned them around (redemption), but never fake-positive or cheesy, and never invent events. If there is little material, keep it short and say the story is still being written.
- strengths: 3-5 named strengths, each with the ids of stories that evidence it.
--- About the user ---
${aboutUser(profile, facts, 60)}`
  return withFallback(
    profile,
    async () => {
      const out = await callJSON(profile.ai, {
        system,
        turns: [{ role: 'user', text: stories.slice(0, 30).map(storyLine).join('\n\n') || '(no stories yet)' }],
        schema: PortraitSchema,
        temperature: 0.7,
      })
      const ids = new Set(stories.map((s) => s.id))
      return {
        archetype: out.archetype,
        headline: out.headline,
        lifeStory: out.lifeStory,
        strengths: out.strengths.slice(0, 5).map((s) => ({ name: s.name, evidence: s.storyIds.filter((i) => ids.has(i)) })),
        by: 'ai' as const,
        at: Date.now(),
        basis: String(stories.length + facts.length),
      }
    },
    () => offlinePortrait(profile, facts, stories),
  )
}

/* ---------------------------- Mock interview ---------------------------- */

export async function scoreAnswer(profile: Profile, question: string, answer: string, stories: Story[]) {
  const lint = lintAnswer(answer)
  // Too-short answers can't be strong, however well-formed: scale by length.
  const rulesScore = Math.round(
    ((lint.scores.star * 1.4 + lint.scores.ownership + lint.scores.length + lint.scores.specificity) / 4.4) *
      (0.45 + 0.55 * lint.scores.length) *
      100,
  )
  const system = `You are a fair, experienced interviewer at a good tech company. The candidate answered a behavioural question. Evaluate the answer:
- score 0-100 (STAR coverage, ownership "I" vs "we", length 1-2.5 min spoken, specificity, measurable result).
- wentWell: 1-3 specific things.
- improve: 1-3 specific, actionable changes.
- followUp: the probing follow-up a real interviewer would ask next (dig into their own decision, a trade-off, a number, or what they'd do differently).
- bestStoryId: which story from their bank fits this question best (or empty).
Automatic measurements: ${lint.words} words (~${lint.seconds}s spoken), "I" ${lint.iCount}×, "we" ${lint.weCount}×, number present: ${lint.hasNumber}.
${COACHING_RULES}
Story bank:
${stories.slice(0, 20).map((s) => `id=${s.id} | ${s.title} | ${s.competencies.join(', ')}`).join('\n') || '(empty)'}`
  return withFallback(
    profile,
    async () => {
      const out = await callJSON(profile.ai, {
        system,
        turns: [{ role: 'user', text: `Question: ${question}\n\nAnswer: ${answer}` }],
        schema: MockSchema,
        temperature: 0.4,
      })
      return { ...out, score: Math.round((Math.max(0, Math.min(100, out.score)) * 2 + rulesScore) / 3), lint }
    },
    () => {
      const improve: string[] = []
      if (!lint.star.action) improve.push('Say clearly what you did: "I decided…", "I built…".')
      if (!lint.star.result) improve.push('End with the result: what changed, ideally with a number.')
      if (lint.weCount > lint.iCount) improve.push(`You said "we" ${lint.weCount}× and "I" ${lint.iCount}×. Own your part.`)
      if (lint.words < 60) improve.push('Too short. Add the specific steps you took and why.')
      if (lint.words > 330) improve.push('Running long. Trim the setup to one or two lines.')
      if (!lint.hasNumber) improve.push('Add a number or proof to back the result.')
      const wentWell: string[] = []
      if (lint.star.action) wentWell.push('Clear about your own actions.')
      if (lint.hasNumber) wentWell.push('Backed it up with a number.')
      if (lint.words >= 60 && lint.words <= 330) wentWell.push('Good length for a spoken answer.')
      return {
        score: rulesScore,
        wentWell: wentWell.length ? wentWell : ['You answered. That is the hardest part.'],
        improve: improve.slice(0, 3),
        followUp: !lint.hasNumber
          ? 'How did you know it worked? What changed, in numbers?'
          : lint.weCount > lint.iCount
            ? 'What was your specific contribution versus the team’s?'
            : ['What was the hardest decision you made there, and what did you trade off?', 'What would you do differently if you faced that again?', 'What feedback did you get afterwards?'][lint.words % 3],
        bestStoryId: '',
        lint,
      }
    },
  )
}

/* ---------------------------------- Prep -------------------------------- */

export async function prepForJob(
  profile: Profile,
  facts: Fact[],
  stories: Story[],
  jd: string,
): Promise<Result<Omit<PrepSheet, 'id' | 'createdAt' | 'jd'>>> {
  const hint = analyseJD(jd)
  const system = `You are an interview prep coach. Given a job description and the user's story bank, build a one-page cheat sheet:
- role, company (from the JD; empty if unknown)
- competencies: 4-7 competency ids the role will probe (from: ${COMPETENCY_IDS})
- values: up to 5 values the company signals
- picks: the best 5-6 DIFFERENT stories from the bank (use exact ids), each with the angle to take for THIS role and why it fits. Prefer recent, high-proof stories.
- gaps: competencies or likely questions with no good story yet, phrased as what to prepare
- askThem: 4-5 smart, specific questions to ask the interviewer, informed by the JD
- pitch: a ~30-second "tell me about yourself" for this role, first person, using only real facts from the profile and stories.
${COACHING_RULES}
--- About the user ---
${aboutUser(profile, facts, 30)}
--- Story bank ---
${stories.slice(0, 40).map(storyLine).join('\n\n') || '(empty: every pick becomes a gap)'}`
  return withFallback(
    profile,
    async () => {
      const out = await callJSON(profile.ai, {
        system,
        turns: [{ role: 'user', text: `Job description:\n${jd.slice(0, 20_000)}` }],
        schema: PrepSchema,
        temperature: 0.4,
        maxTokens: 6000,
      })
      const ids = new Set(stories.map((s) => s.id))
      return {
        ...out,
        role: out.role || hint.role,
        company: out.company || hint.company,
        competencies: out.competencies.filter((c) => COMPETENCIES.some((x) => x.id === c)),
        picks: out.picks.filter((p) => ids.has(p.storyId)).slice(0, 6),
        by: 'ai' as const,
      }
    },
    () => offlinePrep(jd, stories),
  )
}

/* --------------------------------- Intro -------------------------------- */

export async function introFor(profile: Profile, facts: Fact[], stories: Story[], modeId: string) {
  const mode = modeOf(modeId)
  const system = `Write how this person could introduce themselves in a "${mode.label}" setting (${mode.blurb}) when asked "so what do you do?" or "tell me about yourself".
Guidance for this setting: ${mode.introGuide}
Use only real facts below. First person, natural spoken language, 2-4 sentences, specific and a little memorable, no buzzwords, no humblebragging.
Also give 4 conversation starters that fit this person and setting (questions they can ask, ideally ones that invite follow-ups).
--- About the user ---
${aboutUser(profile, facts, 40)}
--- Top stories ---
${stories
  .slice(0, 8)
  .map((s) => `- ${s.title} (${s.competencies.join(', ')})`)
  .join('\n')}`
  return withFallback(
    profile,
    () =>
      callJSON(profile.ai, {
        system,
        turns: [{ role: 'user', text: `Setting: ${mode.label}` }],
        schema: IntroSchema,
        temperature: 0.8,
      }),
    () => offlineIntro(modeId, profile, facts, stories),
  )
}
