import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { onboard, say } from '../e2e/helpers'

const key = (() => {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY
  if (!existsSync('.env.local')) return ''
  return (readFileSync('.env.local', 'utf8').match(/^GEMINI_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '')
})()

test.skip(!key, 'No GEMINI_API_KEY in .env.local')

test('real Gemini: connect, chat, coach, prep', async ({ page }) => {
  const log: string[] = []
  page.on('response', (r) => {
    const m = r.url().match(/models\/([^:]+):generateContent/)
    if (m) log.push(`${r.status()} ${m[1]}`)
  })
  page.on('pageerror', (e) => log.push(`PAGE ERROR ${e.message}`))

  await onboard(page, { key })
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Test connection' }).click()
  await expect(page.getByText(/Connected\. The AI says/)).toBeVisible()

  await page.goto('/capture')
  await say(page, 'Today I fixed a nasty memory leak in our checkout service that cut crash reports by 40%.')
  const reply = await page.locator('.bubble.bio').last().innerText()
  console.log('BIOGRAPHER:', reply)
  await expect(page.getByText(/offline coach/i)).toHaveCount(0)
  await say(page, 'It was hard because nobody could reproduce it, so I wrote a load test that triggered it in 5 minutes.')
  console.log('BIOGRAPHER:', await page.locator('.bubble.bio').last().innerText())
  await expect(page.locator('.receipt').first()).toBeVisible()

  await page.goto('/prep')
  await page.getByLabel('Job description').fill('Backend Engineer at Acme. You will own reliability of payment services, debug production issues, and mentor juniors. '.repeat(2))
  await page.getByRole('button', { name: /Build my cheat sheet/ }).click()
  await expect(page).toHaveURL(/\/prep\/.+/)
  await expect(page.getByText(/AI unavailable/i)).toHaveCount(0)
  console.log('PREP:', (await page.locator('main, .app').first().innerText()).slice(0, 300).replace(/\n+/g, ' | '))

  console.log('GEMINI CALLS:\n' + log.join('\n'))
  expect(log.filter((l) => l.startsWith('PAGE ERROR'))).toEqual([])
})
