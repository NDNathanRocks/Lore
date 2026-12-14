import { expect, test as base } from '@playwright/test'

/** Every test fails if the page throws an uncaught error or logs a React error. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
      page.on('console', (m) => {
        if (m.type() === 'error' && !/Failed to load resource|503|overloaded/.test(m.text())) errors.push(`console: ${m.text().slice(0, 300)}`)
      })
      await use(errors)
      expect(errors, errors.join('\n')).toEqual([])
    },
    { auto: true },
  ],
})
export { expect }
