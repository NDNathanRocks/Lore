export interface Competency {
  id: string
  label: string
  blurb: string
  /** words that hint a story belongs here (used by offline rules) */
  cues: string[]
  questions: string[]
}

export const COMPETENCIES: Competency[] = [
  {
    id: 'leadership',
    label: 'Leadership',
    blurb: 'You set direction or brought people with you, title or not.',
    cues: ['led', 'lead', 'mentor', 'organized', 'organised', 'rallied', 'coordinated', 'captain', 'president', 'onboarded'],
    questions: [
      'Tell me about a time you led without formal authority.',
      'Describe a time you had to get a group moving in the same direction.',
      'Tell me about someone you mentored or helped level up.',
    ],
  },
  {
    id: 'teamwork',
    label: 'Teamwork',
    blurb: 'You made a group better, not just yourself.',
    cues: ['team', 'together', 'pair', 'helped', 'collaborat', 'group', 'partner'],
    questions: [
      'Tell me about a time you worked closely with someone very different from you.',
      'Describe your role in a team project you are proud of.',
      'Tell me about a time you helped a teammate who was struggling.',
    ],
  },
  {
    id: 'conflict',
    label: 'Conflict',
    blurb: 'You disagreed well and something good came out of it.',
    cues: ['disagree', 'conflict', 'argued', 'pushback', 'pushed back', 'tension', 'clash', 'difficult'],
    questions: [
      'Tell me about a time you disagreed with a teammate or manager.',
      'Describe a time you had to deliver an unpopular opinion.',
      'Tell me about a difficult person you had to work with.',
    ],
  },
  {
    id: 'failure',
    label: 'Failure',
    blurb: 'It went wrong, you owned it, and you changed something.',
    cues: ['failed', 'mistake', 'broke', 'outage', 'missed', 'wrong', 'lost', 'rejected', 'messed up'],
    questions: [
      'Tell me about a time you failed.',
      'Describe a mistake you made and what you did about it.',
      'Tell me about a project that did not go to plan.',
    ],
  },
  {
    id: 'ambiguity',
    label: 'Ambiguity',
    blurb: 'Nobody told you the answer, so you found a way.',
    cues: ['unclear', 'ambigu', 'no docs', 'figured out', 'unknown', 'from scratch', 'new to'],
    questions: [
      'Tell me about a time you had to act without all the information.',
      'Describe a problem where the requirements kept changing.',
      'Tell me about a time you had to learn something fast to deliver.',
    ],
  },
  {
    id: 'technical',
    label: 'Technical depth',
    blurb: 'A hard technical problem and how your thinking cracked it.',
    cues: ['bug', 'debug', 'race condition', 'crash', 'service', 'code', 'test', 'frontend', 'backend', 'react', 'python', 'sql', 'performance', 'latency', 'architecture', 'refactor', 'api', 'database', 'deploy', 'algorithm', 'memory', 'migrat', 'shipped'],
    questions: [
      'Walk me through the hardest bug you have fixed.',
      'Tell me about a technical decision you made and its trade-offs.',
      'Describe something you built that you are proud of, technically.',
    ],
  },
  {
    id: 'initiative',
    label: 'Initiative',
    blurb: 'You saw something that needed doing and did it unasked.',
    cues: ['noticed', 'on my own', 'volunteered', 'proposed', 'started', 'side project', 'unasked', 'took it upon'],
    questions: [
      'Tell me about a time you went beyond what was asked.',
      'Describe something you started on your own initiative.',
      'Tell me about a process you improved without being asked.',
    ],
  },
  {
    id: 'impact',
    label: 'Impact',
    blurb: 'A result you can put a number on.',
    cues: ['%', 'percent', 'saved', 'reduced', 'increased', 'users', 'revenue', 'faster', 'hours', 'x '],
    questions: [
      'What is the biggest impact you have had so far?',
      'Tell me about a result you are especially proud of.',
      'Describe a time your work changed a number that mattered.',
    ],
  },
  {
    id: 'growth',
    label: 'Learning & growth',
    blurb: 'Feedback or a gap you turned into a new skill.',
    cues: ['learned', 'feedback', 'improved', 'taught myself', 'course', 'grew', 'practice'],
    questions: [
      'Tell me about a time you received tough feedback.',
      'Describe how you learned a new skill quickly.',
      'What is something you have gotten much better at in the last year?',
    ],
  },
  {
    id: 'communication',
    label: 'Communication',
    blurb: 'You explained, persuaded or presented and it landed.',
    cues: ['presented', 'explained', 'wrote', 'demo', 'talk', 'convinced', 'pitched', 'documentation', 'docs'],
    questions: [
      'Tell me about a time you explained something complex to a non-expert.',
      'Describe a time you persuaded someone to change their mind.',
      'Tell me about a presentation or demo that went well.',
    ],
  },
  {
    id: 'customer',
    label: 'User focus',
    blurb: 'You put the user or customer first and it paid off.',
    cues: ['user', 'customer', 'client', 'feedback from', 'support', 'accessibility', 'ux'],
    questions: [
      'Tell me about a time you went out of your way for a user.',
      'Describe a time user feedback changed what you built.',
    ],
  },
  {
    id: 'pressure',
    label: 'Pressure & priorities',
    blurb: 'Too much to do, too little time, and you chose well.',
    cues: ['deadline', 'pressure', 'urgent', 'prioritiz', 'prioritis', 'crunch', 'last minute', 'overnight'],
    questions: [
      'Tell me about a time you had a tight deadline.',
      'Describe how you handled competing priorities.',
      'Tell me about a time you had to say no to something.',
    ],
  },
  {
    id: 'resilience',
    label: 'Resilience',
    blurb: 'A setback you came back from, and what it taught you.',
    cues: ['setback', 'rejected', 'hard time', 'struggled', 'kept going', 'came back', 'recovered', 'again'],
    questions: [
      'Tell me about the toughest period you have had to push through.',
      'Describe a time you bounced back from a setback.',
    ],
  },
]

export const COMPETENCY_BY_ID = Object.fromEntries(COMPETENCIES.map((c) => [c.id, c]))

export const competencyLabel = (id: string) => COMPETENCY_BY_ID[id]?.label ?? id

/** Questions people get asked in casual settings, used for social quick draw. */
export const SOCIAL_QUESTIONS = [
  'So what do you do?',
  'What have you been up to lately?',
  'What is something you are excited about right now?',
  'What do you do for fun?',
  'Got any good stories from this year?',
  'What is the last thing that made you proud?',
]
