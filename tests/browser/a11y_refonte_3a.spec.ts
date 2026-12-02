import { test } from '@japa/runner'
import type { Page } from 'playwright'
import limiter from '@adonisjs/limiter/services/main'
import { analyze } from '#tests/browser/helpers/axe'

/**
 * Batch 3a (Phase 3.2): axe serious/critical on the course outline (student)
 * and the builder (admin), in light and dark (D-04). The dashboard is covered
 * by accessibility.spec.ts.
 */
async function loginAs(page: Page, email: string) {
  await page.goto('/login')
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill('password')
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 5000 }),
    page.locator('button[type="submit"]').click(),
  ])
}

const CASES: Array<[string, string | null]> = [
  ['/courses/1/outline', 'student'],
  ['/courses/1/builder', 'admin'],
]

test.group('A11y refonte 3a', (group) => {
  // The server runs in this process: reset the per-IP loginThrottle (5/min) between tests.
  group.each.setup(() => limiter.clear())

  for (const [url, role] of CASES) {
    for (const mode of ['light', 'dark'] as const) {
      test(`${url} as ${role ?? 'guest'} in ${mode} has no serious a11y violations`, async ({
        visit,
        assert,
      }) => {
        const page = await visit('/login')
        if (role) await loginAs(page, `${role}@edonis.test`)
        await page.emulateMedia({ colorScheme: mode })
        await page.goto(url)
        await page.locator('h1').first().waitFor()
        assert.equal(
          await page.evaluate('document.documentElement.classList.contains("dark")'),
          mode === 'dark'
        )

        const results = await analyze(page)
        const serious = results.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious'
        )
        if (serious.length > 0) {
          console.log(
            `${url} ${role ?? 'guest'} ${mode}:`,
            serious.map((v) => `${v.id} (${v.impact})`)
          )
        }
        assert.equal(serious.length, 0)
      })
    }
  }
})
