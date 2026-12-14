// Every AI response is JSON validated against one of these schemas.
// Schemas are lenient where it is safe (defaults for arrays) so a slightly-off answer still works.
import { z } from 'zod'

const str = z.string()
const arr = <T extends z.ZodType>(t: T) => z.array(t).default([])

export const FactSchema = z.object({
  kind: str.describe('one of: value, strength, trait, like, dislike, goal, skill, proud, quirk, fact'),
  text: str.describe('short, in the user\'s own framing, 2-12 words, no "the user"'),
  evidence: str.describe('the phrase from the conversation this came from').optional(),
})

export const ProofSchema = z.object({
  kind: str.describe('number | kudos | link'),
  text: str,
})

export const StoryDraftSchema = z.object({
  title: str.describe('short, active, past tense, e.g. "Cut CI time from 20 to 6 minutes"'),
  situation: str.describe('one line of context'),
  task: str.describe('one line: what the user was responsible for'),
  action: str.describe('what the user did, first person "I", specific'),
  result: str.describe('what changed; include numbers only if the user gave them'),
  competencies: arr(str).describe(
    'ids from: leadership, teamwork, conflict, failure, ambiguity, technical, initiative, impact, growth, communication, customer, pressure, resilience',
  ),
  proof: arr(ProofSchema),
  when: str.describe('yyyy or yyyy-mm if known, else empty string').optional(),
  pride: z.number().describe('1-5 how proud they sound').optional(),
})

export const BiographerSchema = z.object({
  reply: str.describe('warm, brief reaction (max 2 sentences) followed by exactly ONE follow-up question'),
  facts: arr(FactSchema),
  story: z
    .object({
      op: str.describe('"new" to start a new story, "update" to improve the current draft'),
      draft: StoryDraftSchema,
    })
    .nullable()
    .optional(),
})
export type BiographerOut = z.infer<typeof BiographerSchema>

export const ImportSchema = z.object({
  facts: arr(FactSchema),
  stories: arr(StoryDraftSchema),
})
export type ImportOut = z.infer<typeof ImportSchema>

export const CoachSchema = z.object({
  score: z.number().describe('0-100 overall quality for interview use'),
  tips: arr(str).describe('2-4 specific, kind, actionable tips, most important first'),
  questions: arr(str).describe('1-3 questions whose answers would strengthen the story'),
  rewrite: z
    .object({ situation: str, task: str, action: str, result: str })
    .describe('tightened STAR using ONLY facts the user gave; first person; never invent numbers')
    .nullable()
    .optional(),
})
export type CoachOut = z.infer<typeof CoachSchema>

export const ZoomSchema = z.object({
  hook: str.describe('~10 seconds spoken (max 30 words), casual, first person'),
  short: str.describe('~30 seconds spoken (60-80 words)'),
  interview: str.describe('~2 minutes spoken (220-300 words), STAR shape but natural speech, 80% on action and result'),
  followUps: arr(z.object({ q: str, a: str.describe('a brief answer the user could give, based only on their facts') })),
  askBack: str.describe('a natural question to ask the other person back after telling this'),
})
export type ZoomOut = z.infer<typeof ZoomSchema>

export const PortraitSchema = z.object({
  archetype: str.describe('"The ___", 1-3 words, playful but dignified, earned by their stories'),
  headline: str.describe('one line, max 14 words, who they are and what they do'),
  lifeStory: str.describe('90-150 words, third person, agency and growth framing, honest about struggles, no clichés'),
  strengths: arr(z.object({ name: str, storyIds: arr(str) })),
})
export type PortraitOut = z.infer<typeof PortraitSchema>

export const MockSchema = z.object({
  score: z.number().describe('0-100'),
  wentWell: arr(str),
  improve: arr(str),
  followUp: str.describe('the tough follow-up question a real interviewer would ask next'),
  bestStoryId: str.describe('id of the story from the bank that best fits the question, or empty').optional(),
})
export type MockOut = z.infer<typeof MockSchema>

export const PrepSchema = z.object({
  role: str,
  company: str,
  competencies: arr(str),
  values: arr(str),
  picks: arr(z.object({ storyId: str, angle: str, why: str })),
  gaps: arr(str),
  askThem: arr(str),
  pitch: str.describe('a 30-second "tell me about yourself" tailored to this role, first person, using only real facts'),
})
export type PrepOut = z.infer<typeof PrepSchema>

export const IntroSchema = z.object({
  intro: str.describe('how to answer "so what do you do?" in this setting, first person, natural, 2-4 sentences'),
  starters: arr(str).describe('4 conversation starters that fit this person and setting'),
})
export type IntroOut = z.infer<typeof IntroSchema>
