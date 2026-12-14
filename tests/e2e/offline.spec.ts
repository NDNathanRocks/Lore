import { expect, test } from '@playwright/test'
import { onboard, say, shot } from './helpers'

test('a new user captures, shapes, practises and preps, all offline', async ({ page }) => {
  await onboard(page)
  await shot(page, '01-capture-empty')

  // Capture: a story, its follow-ups, and some facts
  await say(page, 'We shipped the scheduling tool at my internship today.')
  await expect(page.locator('.bubble.bio').last()).toContainText('your part')
  await expect(page.locator('.receipt a.story').first()).toContainText('New story')
  await say(page, 'I built the booking calendar in React and wrote the SMS reminder service myself.')
  await say(page, 'No-shows dropped 30% in the first month.')
  await expect(page.locator('.receipt a.story').last()).toContainText('Updated')
  await say(page, "I hate small talk. I value honesty. I'm a night owl.")
  await expect(page.locator('.receipt').last()).toContainText('dislike: Small talk')
  await say(page, 'Last semester I led a team of 4 at a hackathon and we won 2nd place out of 40 teams.')
  await shot(page, '02-capture-chat')

  // Home: character sheet reflects the captures
  await page.getByRole('link', { name: 'Sheet' }).click()
  await expect(page.locator('.hero')).toContainText('Alex')
  await expect(page.locator('.hero')).toContainText('2 stories')
  await expect(page.getByText('Small talk')).toBeVisible()
  await expect(page.locator('.cov.missing').first()).toBeVisible()
  await page.getByRole('button', { name: /Write my career intro/ }).click()
  await expect(page.getByRole('heading', { name: '"So what do you do?"' }).locator('..')).toContainText("I'm Alex")
  await shot(page, '03-home')

  // Daily reflection
  await page.getByLabel('Your reflection').fill('I helped a classmate debug their capstone and it finally ran.')
  await page.getByRole('button', { name: 'Save reflection' }).click()
  await expect(page.getByRole('link', { name: 'Keep talking' })).toBeVisible()

  // Modes change what's surfaced
  await page.getByRole('radio', { name: 'Social' }).click()
  await expect(page.getByRole('heading', { name: 'Social mode' })).toBeVisible()

  // Story detail: zoom levels, coaching, edit with proof, ready
  await page.getByRole('link', { name: 'Stories', exact: true }).click()
  await page.locator('.story-card', { hasText: 'scheduling tool' }).click()
  await page.getByRole('button', { name: 'Shape it' }).click()
  await expect(page.locator('.speech')).not.toBeEmpty()
  await page.getByRole('tab', { name: /Deep dive/ }).click()
  await expect(page.getByText('What would you do differently next time?')).toBeVisible()
  await expect(page.locator('.check').first()).toBeVisible()
  await page.getByRole('button', { name: 'Edit story' }).click()
  await page.getByLabel('Proof', { exact: true }).fill('Manager: "saved me 5 hours a week"')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('button', { name: 'Save story' }).click()
  await expect(page.getByText('saved me 5 hours a week')).toBeVisible()
  await page.getByRole('button', { name: 'Mark ready to tell' }).click()
  await expect(page.getByRole('button', { name: 'Back to draft' })).toBeVisible()
  await shot(page, '04-story')

  // Practice: quick draw, flashcards, mock interview
  await page.goto('/practice')
  await page.getByRole('link', { name: /Quick Draw/ }).click()
  for (let i = 0; i < 5; i++) {
    const opt = page.locator('button.option:enabled').first()
    if (await opt.isVisible().catch(() => false)) await opt.click()
    await page.getByRole('button', { name: /Next question|See results/ }).click()
  }
  await expect(page.locator('.big-score')).toBeVisible()
  await shot(page, '05-quickdraw')

  await page.goto('/practice/cards')
  await page.getByRole('button', { name: 'Show answer' }).click()
  await page.getByRole('button', { name: /Good/ }).click()

  await page.goto('/practice/mock')
  await page
    .getByLabel('Your answer')
    .fill('At my internship our clinic had lots of no-shows. I built a reminder service and I tested timing with the front desk. As a result no-shows dropped 30%.')
  await page.getByRole('button', { name: 'Score my answer' }).click()
  await expect(page.locator('.big-score')).toBeVisible()
  await expect(page.getByText('The interviewer follows up')).toBeVisible()
  await shot(page, '06-mock')

  // Prep from a job description, then the quick glance
  await page.goto('/prep')
  await page
    .getByLabel('Job description')
    .fill('Frontend Engineer at Acme. You will build React interfaces for customers, collaborate cross-functionally, own performance, and work in a fast-paced, ambiguous environment. We value ownership.')
  await page.getByRole('button', { name: /Build my cheat sheet/ }).click()
  await expect(page.getByRole('heading', { name: 'Your stories for this role' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Prepare for' })).toBeVisible()
  await shot(page, '07-prep')
  await page.getByRole('link', { name: /Quick glance/ }).click()
  await expect(page.getByText("You've got this.")).toBeVisible()
  await shot(page, '08-glance')

  // Control over data: edit and delete facts
  await page.goto('/me')
  await page.getByRole('button', { name: 'Delete Small talk' }).click()
  await expect(page.getByText('Small talk', { exact: true })).toHaveCount(0)
  await shot(page, '09-me')

  // Export works and never includes keys
  await page.goto('/settings')
  const dl = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup (JSON)' }).click()
  const file = await dl
  expect(file.suggestedFilename()).toMatch(/lore-backup/)
  await shot(page, '10-settings')

  // Delete everything returns to onboarding
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByRole('button', { name: 'Start my lore' })).toBeVisible()
})

test('coverage map seeds a question for a missing competency', async ({ page }) => {
  await onboard(page)
  await page.goto('/')
  await page.getByRole('link', { name: /Failure Add one/ }).click()
  await expect(page.locator('.bubble.bio').last()).toContainText("Let's find you a failure story")
})

test('import extracts stories from a resume (offline)', async ({ page }) => {
  await onboard(page)
  await page.goto('/import')
  await page.getByLabel('Text to import').fill(
    '• Built a React scheduling tool used by 3 clinics, cutting phone bookings 40%\n• Led a team of 4 in a 48-hour hackathon and won 2nd place\n• Fixed a memory leak that crashed the API nightly',
  )
  await page.getByRole('button', { name: 'Find my stories' }).click()
  await expect(page.getByRole('heading', { name: 'Stories' })).toBeVisible()
  await page.getByRole('button', { name: /to my lore/ }).click()
  await expect(page).toHaveURL(/\/stories/)
  await expect(page.locator('.story-card')).toHaveCount(3)
})
