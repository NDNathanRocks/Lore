// Core domain types for Lore. Everything lives on-device (IndexedDB) and can be exported.

export const FACT_KINDS = [
  'value',
  'strength',
  'trait',
  'like',
  'dislike',
  'goal',
  'skill',
  'proud',
  'quirk',
  'fact',
] as const
export type FactKind = (typeof FACT_KINDS)[number]

export type Source = 'chat' | 'import' | 'manual' | 'reflection'

export interface Fact {
  id: string
  kind: FactKind
  text: string
  /** Short quote or reason the fact was captured, so the user can see why. */
  evidence?: string
  source: Source
  createdAt: number
  updatedAt: number
}

export type ProofKind = 'number' | 'kudos' | 'link'
export interface Proof {
  kind: ProofKind
  text: string
}

export interface FollowUp {
  q: string
  a: string
}

export interface ZoomLevels {
  hook: string // ~10 seconds
  short: string // ~30 seconds
  interview: string // ~2 minutes
  followUps: FollowUp[]
  askBack: string
  generatedAt: number
  /** hash of the STAR fields when generated, to know if they are stale */
  basis: string
  by?: 'ai' | 'rules'
}

export interface CoachReport {
  overall: number // 0-100
  checks: CoachCheck[]
  tips: string[]
  questions: string[] // questions that would make the story stronger
  rewrite?: { situation: string; task: string; action: string; result: string }
  by: 'ai' | 'rules'
  at: number
  basis: string
}

export interface CoachCheck {
  id: 'brevity' | 'ownership' | 'result' | 'evidence' | 'action' | 'recency' | 'journey'
  label: string
  score: number // 0-1
  note: string
}

export interface Story {
  id: string
  title: string
  situation: string
  task: string
  action: string
  result: string
  competencies: string[]
  modes: string[]
  pride: number // 1-5
  impact: number // 1-5
  proof: Proof[]
  /** ISO yyyy-mm or yyyy; when it happened */
  when?: string
  status: 'draft' | 'ready'
  zoom?: ZoomLevels
  coach?: CoachReport
  source: Source
  createdAt: number
  updatedAt: number
}

export interface ChatMessage {
  id: string
  role: 'user' | 'biographer'
  text: string
  createdAt: number
  /** Things captured from this message, shown as little receipts under it. */
  captured?: { facts: string[]; stories: string[] }
  offline?: boolean
}

export interface Card {
  id: string
  storyId: string
  beat: 'hook' | 'action' | 'number' | 'askBack'
  front: string
  back: string
  ease: number
  interval: number // days
  reps: number
  lapses: number
  due: number // epoch ms
}

export interface Reflection {
  id: string
  day: string // yyyy-mm-dd
  promptId: string
  prompt: string
  text: string
  createdAt: number
}

export interface PracticeLog {
  id: string
  kind: 'quickdraw' | 'mock' | 'flashcards'
  score: number // 0-100
  detail?: string
  createdAt: number
}

export interface PrepPick {
  storyId: string
  angle: string
  why: string
}
export interface PrepSheet {
  id: string
  role: string
  company: string
  jd: string
  competencies: string[]
  values: string[]
  picks: PrepPick[]
  gaps: string[]
  askThem: string[]
  pitch: string
  by: 'ai' | 'rules'
  createdAt: number
}

export interface Strength {
  name: string
  evidence: string[] // story ids
}

export interface Portrait {
  archetype: string
  headline: string
  lifeStory: string
  strengths: Strength[]
  by: 'ai' | 'rules'
  at: number
  basis: string
}

export type ProviderId = 'gemini' | 'anthropic' | 'openai' | 'offline'

export interface AISettings {
  provider: ProviderId
  geminiKey?: string
  geminiModel?: string
  anthropicKey?: string
  anthropicModel?: string
  openaiKey?: string
  openaiBase?: string
  openaiModel?: string
}

export interface Profile {
  id: 'me'
  name: string
  pronouns?: string
  aim?: string // what they're working toward right now
  stage?: string // e.g. "New-grad software developer"
  mode: string
  xp: number
  streak: number
  bestStreak: number
  lastActiveDay?: string
  freezes: number // streak freezes available (kept light, forgiving)
  portrait?: Portrait
  intros?: Record<string, { intro: string; starters: string[]; by: 'ai' | 'rules'; at: number }>
  /** day key of the reflection prompt being shown and how many times it was skipped */
  promptSkip?: { day: string; n: number }
  voiceName?: string
  speechRate?: number
  ai: AISettings
  onboarded: boolean
  createdAt: number
}
