# Lore

**Your personal story bank and character sheet.** Lore captures your life as it happens, shapes it into stories you can tell, builds a living picture of who you are, and trains you to tell those stories well: in interviews, at networking events, on dates, or on a hard day when you need reminding what you've already done.

The loop: **Capture → Shape → Know yourself → Practice → Use → Feel proud → repeat daily.**

## What's in it

| Area | What it does |
| --- | --- |
| **Biographer** (`+` tab) | Chat (or talk, with voice input) like you would to a friend. It replies warmly, asks one journalist-style follow-up at a time, and quietly extracts facts (likes, values, goals, quirks…) and STAR story drafts. Follow-up answers merge into the story you're working on. |
| **Import** | Paste a resume, LinkedIn About, performance review or cover letter. Pick which extracted stories and facts to keep. |
| **Daily reflection** | A research-backed prompt on the home screen each day (small wins, three good things, self-distancing, best possible self on Sundays, fresh start on Mondays…). |
| **Stories** | STAR with weight on Action and Result, competency and mode tags, pride/impact, proof. Zoom levels: 10-second hook, 30-second, 2-minute interview, and deep dive with follow-ups and a question to ask back. Read-aloud. |
| **Coach** | Instant rules-based checks (short setup, "I" not "we", measurable result, proof, specific action, recency, no humblebrag) plus optional AI tips, questions and a tightened rewrite. Tap a coaching question to answer it in chat and it updates the story. |
| **Character sheet** (home) | Generative sigil avatar, archetype, level, headline, streak, life story written with agency and growth, strengths with evidence bars, proud-of list, competency coverage map ("no failure story yet"), values, likes and dislikes, quirks, weekly "who you became" recap. |
| **Modes** | Career, Locked in, Social, Fun, Romantic. Each changes your intro to "so what do you do?", which facts and stories surface, conversation starters, and questions to ask back. |
| **Practice** | Quick Draw (pick the right story in 8 seconds), Mock interview (scored on STAR, I vs we, length, specificity, then a tough follow-up), spaced-repetition flashcards on each story's beats. |
| **Prep** | Paste a job description to get a one-page cheat sheet: best stories mapped to the role's competencies with the angle to take, gaps to prepare, questions to ask, and a tailored pitch. Copy button, plus a dark **Quick glance** screen for right before you walk in. |
| **What I know about you** | See, edit and delete every captured fact. |
| **Your data** | Everything lives on your device (IndexedDB). Export JSON or Markdown, restore, delete everything. Exports never include API keys. |
| **Why this works** | In-app page explaining the research behind each feature (see `src/lib/research.ts`). |

## AI: free by default, optional, never required

Lore works fully **offline** with a rules-based coach. Add a key in **Settings → AI** to make it much smarter:

- **Google Gemini** (recommended, free tier, no card): get a key at <https://aistudio.google.com/apikey>. Model `auto` picks the newest Flash model your key can use.
- **Claude (Anthropic)**: paid, excellent writing. Default model `claude-opus-5-5`; `claude-haiku-5-5` is cheapest.
- **OpenAI-compatible**: Groq (free tier), OpenRouter, OpenAI, or a local server.

Keys are stored only in your browser and sent only to the provider you pick. Every AI answer is requested as JSON, validated against a schema (`src/lib/ai/schemas.ts`), repaired once if needed, and falls back to the offline coach with a visible notice if the AI is unavailable.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end tests (Playwright; mocks the AI)
npm run build      # production build in dist/ (installable PWA, works offline)
```

## Deploy (free)

It's a static site, so any static host works:

- **Vercel**: `npx vercel` (uses `vercel.json`), or import the repo at vercel.com.
- **Netlify**: drag the `dist/` folder onto app.netlify.com/drop (uses `public/_redirects`).
- **Cloudflare Pages / GitHub Pages**: build command `npm run build`, output `dist`.

Then open it on your phone and choose **Add to Home Screen**.

## Architecture

- Vite + React 19 + TypeScript, React Router, Dexie (IndexedDB), Zod, vite-plugin-pwa.
- `src/lib/`: domain logic, independent of UI
  - `ai/`: providers (Gemini, Anthropic SDK, OpenAI-compatible), JSON extraction, schemas, tasks with prompts
  - `heuristics.ts`: offline biographer, extraction, zoom levels, portrait, prep
  - `lint.ts`: STAR coach checks · `srs.ts`: spaced repetition · `level.ts`: XP and forgiving streaks
  - `research.ts`: principles and citations · `prompts.ts`: daily prompts · `modes.ts`, `competencies.ts`
  - `store.ts`: all writes (keeps XP, coaching and flashcards in sync), export and import
- `src/pages/`: screens · `src/components/`: shared UI, including the generative `Sigil`

## Designed for later (not built yet)

The data model leaves room for these: a weekly recap notification, an end-of-year highlight reel, a shareable public profile (the Markdown export is the seed), GitHub/calendar/email import, friends practising together and sharing updates, and more modes (modes are just data in `modes.ts`).
