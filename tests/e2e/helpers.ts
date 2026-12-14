import { expect, type Page } from '@playwright/test'

export async function onboard(page: Page, opts: { name?: string; key?: string } = {}) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start my lore' }).click()
  await page.getByLabel('What should I call you?').fill(opts.name ?? 'Alex')
  await page.getByRole('button', { name: 'New-grad software developer' }).click()
  await page.getByPlaceholder('e.g. my first full-time SWE role').fill('My first full-time SWE role')
  await page.getByRole('button', { name: 'Continue' }).click()
  if (opts.key) {
    await page.getByLabel('Gemini API key').fill(opts.key)
    await page.getByRole('button', { name: /Save key/ }).click()
  } else {
    await page.getByRole('button', { name: /Skip for now/ }).click()
  }
  await expect(page).toHaveURL(/\/capture/)
}

export async function say(page: Page, text: string) {
  const box = page.getByLabel('Message the biographer')
  await box.fill(text)
  await box.press('Enter')
  // wait for the biographer's reply to the message
  await expect(page.locator('.bubble.user').last()).toContainText(text.slice(0, 20))
  await expect(page.locator('.typing')).toHaveCount(0)
}

export async function shot(page: Page, name: string) {
  await page.screenshot({ path: `.playwright-mcp/e2e/${name}.png`, fullPage: true })
}

/* ------------------------------ Fake Gemini ------------------------------ */

const STAR = {
  title: 'Cut clinic no-shows with SMS reminders',
  situation: 'At my internship, a clinic lost hours to no-shows.',
  task: 'I owned the reminder feature.',
  action:
    'I built the booking calendar in React, wrote the SMS reminder service, and I ran a two-week pilot with the front desk to tune timing.',
  result: 'No-shows dropped 30% in the first month and the manager saved 5 hours a week.',
  competencies: ['technical', 'impact', 'customer'],
  proof: [{ kind: 'number', text: '30% fewer no-shows' }],
  when: '2026-11',
  pride: 4,
}

export function fakeGemini(system: string, user: string): unknown {
  const ids = [...system.matchAll(/id=([\w-]+)/g), ...user.matchAll(/id=([\w-]+)/g)].map((m) => m[1])
  if (system.includes('connectivity check')) return { ok: true, hello: 'Hello there, friend' }
  if (system.includes("Lore's biographer"))
    return {
      reply: 'Ooh, a real win. What was the trickiest part for you personally?',
      facts: [{ kind: 'skill', text: 'React', evidence: 'built the booking calendar in React' }],
      story: /shipped|built|fixed/i.test(user) ? { op: 'new', draft: STAR } : null,
    }
  if (system.includes('turn documents'))
    return { facts: [{ kind: 'skill', text: 'TypeScript' }], stories: [STAR, { ...STAR, title: 'Won 2nd at a hackathon', competencies: ['teamwork', 'pressure'] }] }
  if (system.includes("Lore's story coach"))
    return { score: 88, tips: ['Lead with the 30% number.'], questions: ['Who else was involved?'], rewrite: null }
  if (system.includes('spoken versions'))
    return {
      hook: 'I cut no-shows at a clinic by 30% with a reminder system I built.',
      short: 'At my internship I built a booking calendar and SMS reminders. No-shows fell 30%.',
      interview: 'Situation line.\n\nI built it.\n\nNo-shows fell 30%.',
      followUps: [{ q: 'Why SMS?', a: 'Patients ignore email.' }],
      askBack: 'What is the most useful thing you have built?',
    }
  if (system.includes('character sheet'))
    return {
      archetype: 'The Fixer',
      headline: 'New-grad developer who builds tools people use',
      lifeStory: 'Alex builds practical things. AI-written story.',
      strengths: [{ name: 'Shipping', storyIds: ids.slice(0, 1) }],
    }
  if (system.includes('fair, experienced interviewer'))
    return { score: 80, wentWell: ['Clear ownership'], improve: ['Add a number'], followUp: 'How did you measure no-shows?', bestStoryId: ids[0] ?? '' }
  if (system.includes('interview prep coach'))
    return {
      role: 'Frontend Engineer',
      company: 'Acme',
      competencies: ['technical', 'customer'],
      values: ['ownership'],
      picks: ids.slice(0, 1).map((id) => ({ storyId: id, angle: 'User impact', why: 'Role is user-facing' })),
      gaps: ['A conflict story'],
      askThem: ['What does success look like?'],
      pitch: 'I am a new-grad developer who ships useful tools.',
    }
  if (system.includes('introduce themselves')) return { intro: 'I build tools people actually use.', starters: ['What are you building?'] }
  return {}
}

export async function mockGemini(page: Page, mode: 'ok' | 'fail' = 'ok') {
  await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
    const url = route.request().url()
    if (mode === 'fail') return route.fulfill({ status: 503, body: 'overloaded' })
    if (url.includes('/models?')) return route.fulfill({ json: { models: [{ name: 'models/gemini-9-flash', supportedGenerationMethods: ['generateContent'] }] } })
    const body = route.request().postDataJSON() as {
      systemInstruction: { parts: { text: string }[] }
      contents: { parts: { text: string }[] }[]
    }
    const system = body.systemInstruction.parts[0].text
    const user = body.contents.map((c) => c.parts[0].text).join('\n')
    return route.fulfill({ json: { candidates: [{ content: { parts: [{ text: JSON.stringify(fakeGemini(system, user)) }] } }] } })
  })
}
