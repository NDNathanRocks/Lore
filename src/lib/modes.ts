import type { FactKind } from './types'

export interface Mode {
  id: string
  label: string
  color: string
  ink: string
  /** One line on what the mode is for */
  blurb: string
  /** How "so what do you do?" should be answered in this setting */
  introGuide: string
  /** Fact kinds to put up front in this mode */
  surfaces: FactKind[]
  /** Competencies whose stories fit this setting best */
  competencies: string[]
  starters: string[]
  /** Whether stories in this mode should end with a question to ask back */
  askBack: boolean
  zoom: 'hook' | 'short' | 'interview'
}

export const MODES: Mode[] = [
  {
    id: 'career',
    label: 'Career',
    color: '#3b5bdb',
    ink: '#ffffff',
    blurb: 'Interviews, networking, coffee chats.',
    introGuide:
      'Role, the kind of problems you love, one proof point, where you are heading. Under 30 seconds.',
    surfaces: ['skill', 'strength', 'proud', 'goal'],
    competencies: ['technical', 'impact', 'leadership', 'initiative', 'failure', 'conflict', 'ambiguity'],
    starters: [
      'What is the most interesting problem your team is working on right now?',
      'What does a great first 90 days look like in your role?',
      'How did you end up doing what you do?',
      'What is something your team does differently from most?',
    ],
    askBack: true,
    zoom: 'interview',
  },
  {
    id: 'lockedin',
    label: 'Locked in',
    color: '#5f3dc4',
    ink: '#ffffff',
    blurb: 'Your own reminder of why you are doing this.',
    introGuide:
      'Talk to yourself: what you are building toward, the proof you can do hard things, the next small step.',
    surfaces: ['goal', 'value', 'proud', 'strength'],
    competencies: ['resilience', 'growth', 'pressure', 'impact', 'initiative'],
    starters: [
      'What is the one thing that would make today a win?',
      'What did past-you get through that present-you can lean on?',
      'What would you do this week if you were not afraid of looking silly?',
    ],
    askBack: false,
    zoom: 'short',
  },
  {
    id: 'social',
    label: 'Social',
    color: '#e8590c',
    ink: '#ffffff',
    blurb: 'Parties, new friends, meeting people.',
    introGuide:
      'Lead with what you enjoy, not your job title. Share a small story, then ask them something back.',
    surfaces: ['like', 'quirk', 'trait', 'value'],
    competencies: ['teamwork', 'growth', 'resilience', 'communication'],
    starters: [
      'What is keeping you busy outside of work lately?',
      'What is the best thing you have eaten this month?',
      'Working on anything fun right now?',
      'How do you know the host?',
    ],
    askBack: true,
    zoom: 'hook',
  },
  {
    id: 'fun',
    label: 'Fun',
    color: '#f59f00',
    ink: '#1f1d36',
    blurb: 'Banter, games, light stories.',
    introGuide: 'Your weirdest hobby, a funny fail, a hot take. Keep it light and let them riff.',
    surfaces: ['quirk', 'like', 'dislike', 'trait'],
    competencies: ['failure', 'resilience', 'initiative'],
    starters: [
      'What is a hill you will absolutely die on?',
      'What is the most useless skill you have?',
      'What is something you are irrationally good at?',
    ],
    askBack: true,
    zoom: 'hook',
  },
  {
    id: 'romantic',
    label: 'Romantic',
    color: '#d6336c',
    ink: '#ffffff',
    blurb: 'Dates and getting to know someone.',
    introGuide:
      'What lights you up and why. Values over achievements, curiosity over performance. Ask a real question back.',
    surfaces: ['value', 'like', 'quirk', 'goal'],
    competencies: ['growth', 'resilience', 'teamwork'],
    starters: [
      'What is something you are looking forward to this year?',
      'What does a perfect Sunday look like for you?',
      'What is something you changed your mind about recently?',
      'Who in your life has shaped you the most?',
    ],
    askBack: true,
    zoom: 'hook',
  },
]

export const MODE_BY_ID = Object.fromEntries(MODES.map((m) => [m.id, m]))
export const modeOf = (id: string | undefined) => MODE_BY_ID[id ?? 'career'] ?? MODES[0]
