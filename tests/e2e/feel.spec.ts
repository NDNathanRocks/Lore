import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { onboard, say, shot } from './helpers'

/** Record every sound the app plays. */
async function listen(page: Page) {
  await page.addInitScript(() => {
    ;(window as unknown as { __sounds: string[] }).__sounds = []
    window.addEventListener('lore:sound', (e) => (window as unknown as { __sounds: string[] }).__sounds.push((e as CustomEvent).detail))
  })
  return () => page.evaluate(() => (window as unknown as { __sounds: string[] }).__sounds)
}

test('capture feels alive: sounds, one XP chip, a level-up moment', async ({ page }) => {
  // This test looks at the level-up itself, so don't auto-dismiss it.
  await page.removeLocatorHandler(page.locator('.levelup'))
  const sounds = await listen(page)
  await onboard(page)

  await say(page, 'We shipped the scheduling tool at my internship today.')
  const heard = await sounds()
  expect(heard).toContain('send')
  expect(heard).toContain('receive')
  await expect(page.locator('.receipt.fresh a.story')).toBeVisible()
  await expect.poll(sounds).toContain('story')

  // XP shows as a single chip, never a stack of banners
  await expect(page.locator('.xp-chip')).toHaveCount(1)
  await expect(page.locator('.toast.xp')).toHaveCount(0)

  // Keep capturing until the character levels up
  for (const line of [
    'I built the booking calendar in React.',
    'No-shows dropped 30% in the first month.',
    "I hate small talk. I value honesty. I'm a night owl.",
    'Last semester I led a team of 4 at a hackathon and we won 2nd place out of 40 teams.',
    'I fixed a flaky deploy pipeline that cut release time by half.',
  ]) {
    if ((await sounds()).includes('level')) break
    await say(page, line)
  }
  const lv = page.getByRole('dialog', { name: /Level \d/ })
  await expect(lv).toBeVisible()
  await expect.poll(sounds).toContain('level')
  await page.waitForTimeout(1200)
  await shot(page, 'feel-01-levelup')
  await expect(page.getByRole('button', { name: 'Keep going' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(lv).toHaveCount(0)
})

test('practice gives feedback: right/wrong sounds, card flip, keyboard grading', async ({ page }) => {
  const sounds = await listen(page)
  await onboard(page)
  await say(page, 'Last semester I led a team of 4 at a hackathon and we won 2nd place out of 40 teams.')
  await say(page, 'We shipped the scheduling tool at my internship and no-shows dropped 30%.')

  await page.goto('/practice/quickdraw')
  await page.locator('button.option').first().click()
  await expect.poll(async () => (await sounds()).some((s) => s === 'right' || s === 'wrong')).toBe(true)
  await expect(page.locator('button.option.right, button.option.wrong').first()).toBeVisible()

  await page.goto('/practice/cards')
  await expect(page.locator('.flip-card')).not.toHaveClass(/flipped/)
  await page.keyboard.press('Space')
  await expect(page.locator('.flip-card')).toHaveClass(/flipped/)
  await expect.poll(sounds).toContain('flip')
  await shot(page, 'feel-02-card')
  const left = await page.getByText(/\d+ left/).innerText()
  await page.keyboard.press('3') // Good
  await expect(page.getByText(/\d+ left|caught up/).first()).not.toHaveText(left)
})

test('sound can be turned off and stays off', async ({ page }) => {
  const sounds = await listen(page)
  await onboard(page)
  await page.goto('/settings')
  const sw = page.getByRole('switch', { name: /Sound effects/ })
  await expect(sw).toBeChecked()
  await sw.click()
  await expect(sw).not.toBeChecked()
  await shot(page, 'feel-03-settings')

  await page.reload()
  await expect(page.getByRole('switch', { name: /Sound effects/ })).not.toBeChecked()
  await page.goto('/capture')
  const before = (await sounds()).length
  await say(page, 'Fixed a nasty bug today.')
  expect((await sounds()).length).toBe(before)
})
