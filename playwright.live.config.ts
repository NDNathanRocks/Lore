// Live tests against the real Gemini API. Needs GEMINI_API_KEY in .env.local (never committed).
// Run: npx playwright test -c playwright.live.config.ts
import base from './playwright.config'
import { defineConfig } from '@playwright/test'

export default defineConfig({ ...base, testDir: 'tests/live', timeout: 180_000, expect: { timeout: 60_000 }, fullyParallel: false })
