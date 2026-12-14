// The evidence Lore is built on. Shown in-app ("Why this works") and woven into coaching.
// Keep claims modest: what the study found, not more.

export interface Principle {
  id: string
  title: string
  gist: string
  inLore: string
  source: string
  area: 'telling' | 'connecting' | 'growing' | 'remembering'
}

export const PRINCIPLES: Principle[] = [
  {
    id: 'action-result',
    area: 'telling',
    title: 'Spend your time on Action and Result',
    gist:
      'Interviewers mostly want to hear what you did and what changed. Most people spend the bulk of their answer on setup.',
    inLore:
      'The coach flags long setups and asks you to keep Situation and Task to a line or two each.',
    source: 'Common guidance from structured behavioural interviewing practice (STAR / CAR methods).',
  },
  {
    id: 'i-not-we',
    area: 'telling',
    title: 'Say "I", and use recent stories',
    gist:
      'The interviewer is hiring you, not your team. Name your part plainly, and pick stories from the last two or three years.',
    inLore: 'The coach counts "we" against "I" in your Action and nudges you when a story is old.',
    source: 'Common guidance from structured behavioural interviewing practice.',
  },
  {
    id: 'evidence',
    area: 'telling',
    title: 'Back claims with evidence',
    gist:
      'A self-promotional claim paired with information that substantiates it is judged more favourably than the same claim alone.',
    inLore: 'Every story has a Proof section, and the coach always asks for a number, a quote or a link.',
    source:
      "O'Mara, Kunz, Receveur & Corbin (2019). Is self-promotion evaluated more positively if it is accurate? Self and Identity.",
  },
  {
    id: 'humblebrag',
    area: 'telling',
    title: 'Never humblebrag',
    gist:
      'Humblebragging is liked less and seen as less sincere than straightforward bragging, and even than complaining. Being direct about a real win beats disguising it.',
    inLore:
      'The coach flags "I\'m so bad at this but…" patterns and helps you say the win straight, then tell the journey behind it.',
    source: 'Sezer, Gino & Norton (2018). Humblebragging: A distinct and ineffective self-presentation strategy. JPSP.',
  },
  {
    id: 'overestimate',
    area: 'telling',
    title: 'Brag less than you think, show more',
    gist:
      'People who self-promote overestimate how happy and proud listeners feel for them, and underestimate how annoyed they feel.',
    inLore: 'Zoom levels keep the hook short and specific, and let the listener ask for more.',
    source:
      'Scopelliti, Loewenstein & Vosgerau (2015). You call it "self-exuberance"; I call it "bragging". Psychological Science.',
  },
  {
    id: 'not-a-script',
    area: 'remembering',
    title: 'Treat STAR as a guide, not a script',
    gist: 'Memorised word-for-word answers sound canned. Know the shape and the key beats, then speak freely.',
    inLore: 'Flashcards drill the beats (hook, your key action, the number), never the full paragraph.',
    source: 'Common guidance from interview coaching practice.',
  },
  {
    id: 'retrieval',
    area: 'remembering',
    title: 'Recall beats rereading',
    gist:
      'Practising pulling something out of memory builds far stronger recall than reviewing it again, and spacing that practice out works better than cramming.',
    inLore: 'Quick Draw makes you retrieve the right story under time pressure, and flashcards are spaced out automatically.',
    source:
      'Roediger & Karpicke (2006). Test-enhanced learning. Psychological Science. Cepeda et al. (2006). Distributed practice in verbal recall tasks. Psychological Bulletin.',
  },
  {
    id: 'follow-up',
    area: 'connecting',
    title: 'Ask questions back, especially follow-ups',
    gist:
      'People who ask more questions, particularly follow-up questions, are liked more by their conversation partners.',
    inLore: 'Social modes pair each story with a question to ask back, and conversation starters live in every mode.',
    source:
      'Huang, Yeomans, Brooks, Minson & Gino (2017). It doesn\'t hurt to ask: Question-asking increases liking. JPSP.',
  },
  {
    id: 'liking-gap',
    area: 'connecting',
    title: 'They like you more than you think',
    gist:
      'After a first conversation, people consistently underestimate how much the other person liked them.',
    inLore: 'Quick Glance reminds you of this right before you walk into a room.',
    source:
      'Boothby, Cooney, Sandstrom & Clark (2018). The liking gap in conversations. Psychological Science.',
  },
  {
    id: 'beautiful-mess',
    area: 'connecting',
    title: 'Showing a struggle reads as courage',
    gist:
      'People judge their own vulnerability as weakness, but see the same vulnerability in others as brave and positive.',
    inLore: 'The coach encourages failure stories and the honest journey behind a win.',
    source: 'Bruk, Scholl & Bless (2018). Beautiful mess effect. JPSP.',
  },
  {
    id: 'narrative-identity',
    area: 'growing',
    title: 'Tell your life with agency and growth',
    gist:
      'People whose life stories feature agency, growth and redemption (bad turning to good) tend to report higher wellbeing.',
    inLore:
      'Your life story is written around what you did and how you grew, honestly, without pretending the hard parts were fine.',
    source:
      'McAdams & McLean (2013). Narrative identity. Current Directions in Psychological Science. Adler, Lodi-Smith, Philippe & Houle (2016). Personality and Social Psychology Review.',
  },
  {
    id: 'heros-journey',
    area: 'growing',
    title: 'See your story as a journey',
    gist: 'Re-telling your life as a Hero\'s Journey (a calling, challenges, growth) increased people\'s sense of meaning.',
    inLore: 'Your character sheet has an archetype and a journey, and the biographer asks about turning points.',
    source:
      'Rogers, Bastian, et al. (2023). Seeing your life story as a Hero\'s Journey increases meaning in life. JPSP.',
  },
  {
    id: 'small-wins',
    area: 'growing',
    title: 'Small wins compound',
    gist: 'Of everything that lifts motivation at work, making progress in meaningful work matters most, even small progress.',
    inLore: 'The daily prompt asks for one small thing you handled well, and every capture shows on your sheet.',
    source: 'Amabile & Kramer (2011). The Progress Principle. Harvard Business Review Press.',
  },
  {
    id: 'three-good-things',
    area: 'growing',
    title: 'Write down what went well',
    gist:
      'Writing three things that went well each day, and why, raised happiness and lowered depressive symptoms for months in a randomised trial.',
    inLore: 'One of the rotating daily prompts.',
    source: 'Seligman, Steen, Park & Peterson (2005). Positive psychology progress. American Psychologist.',
  },
  {
    id: 'best-possible-self',
    area: 'growing',
    title: 'Picture your best possible self',
    gist: 'Writing about your best possible future self boosts optimism and mood.',
    inLore: 'A weekly prompt that feeds your "where I\'m heading" section.',
    source:
      'King (2001). The health benefits of writing about life goals. PSPB. Meevissen, Peters & Alberts (2011).',
  },
  {
    id: 'self-distancing',
    area: 'growing',
    title: 'Reflect from a step back',
    gist:
      'Thinking about a hard moment in the third person, or as an observer, helps people reflect without spiralling.',
    inLore: 'Some reflection prompts ask you to describe a moment as if a friend were watching.',
    source: 'Kross et al. (2014). Self-talk as a regulatory mechanism. JPSP. Kross & Ayduk (2017).',
  },
  {
    id: 'values-affirmation',
    area: 'growing',
    title: 'Affirm your values before a big moment',
    gist:
      'Briefly writing about a value that matters to you can buffer stress and defensiveness in evaluative situations.',
    inLore: 'Quick Glance offers a 60-second values check before an interview.',
    source: 'Cohen & Sherman (2014). The psychology of change: Self-affirmation and social psychological intervention. Annual Review of Psychology.',
  },
  {
    id: 'expressive-writing',
    area: 'growing',
    title: 'Putting it into words helps',
    gist: 'Writing about experiences and making sense of them is linked to better wellbeing over time.',
    inLore: 'The biographer is a low-pressure place to talk things through.',
    source: 'Pennebaker (1997). Writing about emotional experiences as a therapeutic process. Psychological Science.',
  },
  {
    id: 'fresh-start',
    area: 'growing',
    title: 'Use fresh starts',
    gist: 'People are more likely to pursue goals after temporal landmarks: a new week, month, birthday.',
    inLore: 'Mondays bring a weekly recap of who you became, and a fresh-start nudge.',
    source: 'Dai, Milkman & Riis (2014). The fresh start effect. Management Science.',
  },
  {
    id: 'kind-streaks',
    area: 'growing',
    title: 'Keep streaks kind',
    gist:
      'Self-compassion after a lapse supports getting back on track better than self-criticism.',
    inLore: 'Streaks come with free freezes, and a missed day never wipes out your progress.',
    source: 'Breines & Chen (2012). Self-compassion increases self-improvement motivation. PSPB.',
  },
]

export const PRINCIPLE_BY_ID = Object.fromEntries(PRINCIPLES.map((p) => [p.id, p]))

/** The short coaching rules injected into AI prompts. */
export const COACHING_RULES = `Coaching rules (evidence-based):
- Weight: Situation and Task are one line each. Most of the story is Action (what *I* did, specific steps, decisions, trade-offs) and Result (what changed, ideally a number).
- Ownership: "I" not "we" for the person's own actions. Credit the team where due, but make their part clear.
- Evidence: every claim should have proof: a number, a quote or kudos, a link. Ask for it if missing; never invent numbers.
- No humblebragging: say the win directly and tell the journey behind it, not just the trophy.
- Recency: prefer stories from the last 2-3 years for interviews.
- Not a script: aim for the shape and key beats, natural spoken language, no buzzwords.
- Vulnerability: failure and struggle stories are valuable when they show ownership and what changed after.
- Honesty: never fabricate facts, numbers, names or outcomes. Use only what the user said. If something is missing, ask.`
