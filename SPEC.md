# Build "Lore": a personal story bank and character profile

You're building a product end to end. Treat this as a product brief, not a spec. Make good calls on stack, structure and UX yourself, and keep going until it's a finished, polished app that a real person would use every day. Use your judgment wherever this brief is vague.

## The problem

Most people, and new grads especially, can't explain who they are. They forget their own wins, freeze when an interviewer says "tell me about a time when…", undersell themselves at networking events, and don't have a clear story about where they're going. The material is all there. It's just scattered across memory, resumes, chats and old screenshots, and it's never been shaped into stories they can tell.

Lore fixes that. It captures your life as it happens, turns it into stories, builds a living picture of who you are, and trains you to tell those stories well in any setting.

## Who it's for

Start with one user: a new-grad software developer who's job hunting, values efficiency, and wants something he'll open daily. Build it so anyone could use it later, and so it's something people would want to share.

## Core loop

**Capture → Shape → Know yourself → Practice → Use → Feel proud → repeat daily**

### 1. Capture (it should take almost no effort)
- The main input is a friendly chat with an AI "biographer". You talk or type the way you would to a friend ("fixed a nasty bug today", "I hate small talk", "my team shipped the scheduling tool"). It responds warmly, asks one good follow-up at a time like a journalist would, and quietly pulls structured facts out of the conversation: likes, dislikes, values, traits, goals, skills, things you're proud of, and STAR stories.
- Voice input wherever possible, since talking is faster than typing.
- Import: paste a resume, LinkedIn "About" section, performance review or old cover letter, and it extracts facts and draft stories in bulk.
- A daily reflection prompt on the home screen ("What's one small thing you handled well today?") so the profile grows day by day.

### 2. Shape: STAR stories done properly
- Every story has Situation, Task, Action and Result, competency tags (leadership, conflict, failure, ambiguity, technical depth, initiative…), mode tags, a pride rating, and proof (numbers, kudos, links).
- The AI coaches each story. It pushes for "I" over "we", insists on a measurable Result, keeps Situation and Task short, and puts the weight on Action and Result.
- **Zoom levels** for every story: a 10-second hook for casual chat, a 30-second version for networking, a 2-minute version for interviews, and a deep dive with likely follow-up questions and answers.
- Text-to-speech so you can hear your story told back to you.

### 3. Know yourself: the character dashboard
The home screen is the user's "character sheet". It should feel delightful and personal, not like a CRM.
- Avatar, name, an archetype/title, a level that grows as you add to it, and a one-line headline.
- A short **life story** written with agency and growth framing: how the person got here, what they're building toward.
- Strengths with evidence bars, values, likes and dislikes, and quirks.
- **Proud of**: achievements ranked by pride and impact.
- A **coverage map** of competencies, showing which kinds of story you have and which are missing ("no failure story yet").
- A "what I know about you" panel where the user can see, edit and delete every captured fact. They should always feel in control.

### 4. Modes and moods
Switch between **Career, Locked in, Social, Fun, Romantic** (and leave room for more). Each mode changes which stories are surfaced, how you'd introduce yourself ("so what do you do?" means something different on a date than at an interview), and good conversation starters. Stories can belong to several modes.

### 5. Practice: train recall, not scripts
- **Quick draw**: a random question appears and you have a few seconds to pick the right story from your bank. Recalling the right story under pressure is the actual skill interviews test.
- **Mock interview**: answer out loud or by typing. The AI scores STAR coverage, I vs we, length and specificity, then asks the tough follow-up a real interviewer would.
- **Flashcards with spaced repetition** on each story's key beats (hook, action, number), so you remember the shape without sounding memorized.
- Streaks and XP, kept light. They're there for motivation, not to make it a game.

### 6. Use it in real life
- **Interview prep**: paste a job description and get the best 5–6 stories mapped to the role's competencies and values, the angle to take with each, gaps to prepare for, and smart questions to ask back. Present it as a one-page cheat sheet with a copy button.
- Quick-glance mode before walking into a room: top hooks and numbers only.

## Research to build in
Bake these into the AI's coaching and the app's tips:
- Interviewers mostly care about Action and Result, yet people spend most of their answer on setup. Keep Situation and Task to a line or two.
- Say "I" and not "we". Use recent stories (the last 2–3 years).
- Claims backed by evidence or corroboration land much better than bare self-promotion, so always attach numbers and proof.
- Humblebragging backfires and comes across worse than honest bragging. Coach people to be direct and to tell the journey, not just the trophy.
- Asking follow-up questions makes people more liked in conversation. Social modes should pair each story with a question to ask back.
- Narrative identity research (McAdams): people who tell their life with themes of agency, growth and redemption tend to report greater wellbeing. The life-story summary should reflect that honestly, never in a fake-positive way.
- Treat STAR as a guide, not a script. Over-rehearsed answers sound canned.

## Quality bar
- It should be beautiful and feel personal, warm and a little playful. Mobile first, because people will capture on their phones.
- No friction: the chat is the default way to add things, and forms are only for editing.
- Data should last and belong to the user: export everything, delete anything.
- AI output is always parsed as structured JSON and validated. Handle failures gracefully.
- Empty states should teach the user what to do next.
- Test the whole flow as a real user would before calling it done.

## Later ideas (design for them, don't build yet)
Weekly "who you became this week" recap, end-of-year highlight reel, a shareable public profile page, importing from GitHub/calendar/email, friends practicing with each other, and more modes.
