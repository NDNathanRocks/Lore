import { expect, test } from '@playwright/test'
import { mockGemini, onboard, say, shot } from './helpers'

test('with a Gemini key, the AI drives capture, coaching, portrait and prep', async ({ page }) => {
  await mockGemini(page)
  await onboard(page, { key: 'test-key' })
  await expect(page.getByText('Offline coach is on')).toHaveCount(0)

  await say(page, 'I shipped the clinic reminder feature today')
  await expect(page.locator('.bubble.bio').last()).toContainText('trickiest part for you personally')
  await expect(page.locator('.receipt')).toContainText('Cut clinic no-shows with SMS reminders')
  await expect(page.locator('.receipt')).toContainText('skill: React')

  // Story: AI zoom + coaching
  await page.locator('.receipt a.story').click()
  await page.getByRole('button', { name: 'Shape it' }).click()
  await page.getByRole('tab', { name: /Hook/ }).click()
  await expect(page.locator('.speech')).toContainText('I cut no-shows at a clinic by 30%')
  await page.getByRole('button', { name: /Deeper AI coaching/ }).click()
  await expect(page.getByText('Lead with the 30% number.')).toBeVisible()
  await shot(page, 'ai-01-story')

  // Portrait
  await page.goto('/')
  await page.getByRole('button', { name: /Write it with AI/ }).click()
  await expect(page.locator('.archetype')).toHaveText('The Fixer')
  await expect(page.getByText('AI-written story')).toBeVisible()
  await shot(page, 'ai-02-home')

  // Prep picks reference real stories
  await page.goto('/prep')
  await page.getByLabel('Job description').fill('Frontend Engineer at Acme building customer-facing React apps. '.repeat(3))
  await page.getByRole('button', { name: /Build my cheat sheet/ }).click()
  await expect(page.getByText('I am a new-grad developer who ships useful tools.')).toBeVisible()
  await expect(page.getByRole('link', { name: /Cut clinic no-shows/ })).toBeVisible()

  // Settings connection test
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Test connection' }).click()
  await expect(page.getByText('Hello there, friend')).toBeVisible()
})

test('when the AI is down, Lore falls back to the offline coach and says so', async ({ page }) => {
  await mockGemini(page, 'fail')
  await onboard(page, { key: 'test-key' })
  await say(page, 'I fixed a flaky test that blocked deploys.')
  await expect(page.locator('.toast.warn')).toContainText('used the offline coach')
  await expect(page.locator('.receipt a.story')).toBeVisible()
})
