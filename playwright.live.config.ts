// Live tests against the real Gemini API. Needs GEMINI_API_KEY in .env.local (never committed).
// Run: npx playwright test -c playwright.live.config.ts
import base from './playwright.config'
import { defineConfig } from '@playwright/test'

// LORE_URL=https://… to test a deployed site instead of the local dev server.
const url = process.env.LORE_URL
export default defineConfig({
  ...base,
  ...(url ? { use: { ...base.use, baseURL: url }, webServer: undefined } : {}),
  testDir: 'tests/live', timeout: 180_000, expect: { timeout: 60_000 }, fullyParallel: false })
