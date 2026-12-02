import { test } from '@japa/runner'
import limiter from '@adonisjs/limiter/services/main'

test.group('Authentication', (group) => {
  // The server runs in this process: reset the per-IP loginThrottle (5/min) between tests.
  group.each.setup(() => limiter.clear())
  test('can visit login page', async ({ visit }) => {
    const page = await visit('/login')

    await page.assertExists('input[type="email"]')
    await page.assertExists('input[type="password"]')
    await page.assertTextContains('h1', 'Edonis LMS')
  })

  test('can login with valid credentials', async ({ visit }) => {
    const page = await visit('/login')

    await page.locator('input[type="email"]').fill('admin@edonis.test')
    await page.locator('input[type="password"]').fill('password')

    // Click submit and wait for navigation with shorter timeout
    await Promise.all([
      page.waitForURL('**/dashboard', { timeout: 5000 }),
      page.locator('button[type="submit"]').click(),
    ])

    await page.assertPath('/dashboard')
  })

  test('shows validation errors on invalid login', async ({ visit }) => {
    const page = await visit('/login')

    await page.locator('input[type="email"]').fill('invalid@example.com')
    await page.locator('input[type="password"]').fill('wrongpassword')
    await page.locator('button[type="submit"]').click()

    // Wait a bit for any potential error messages
    await page.waitForTimeout(1000)

    // Should stay on login page
    await page.assertPath('/login')
  })

  test('can navigate to register page', async ({ visit }) => {
    const page = await visit('/login')

    // Click link and wait for navigation
    const link = page.locator('form a[href="/register"]')
    await link.click()
    await page.waitForURL('**/register', { timeout: 5000 })

    await page.assertPath('/register')
    // Check for CardTitle which renders as h3
    await page.assertExists('h3:has-text("Inscription")')
  })

  test('can logout successfully', async ({ visit }) => {
    // First login
    const page = await visit('/login')
    await page.locator('input[type="email"]').fill('admin@edonis.test')
    await page.locator('input[type="password"]').fill('password')

    await Promise.all([
      page.waitForURL('**/dashboard', { timeout: 5000 }),
      page.locator('button[type="submit"]').click(),
    ])

    // Logout lives in the avatar menu
    await page.getByRole('button', { name: 'Menu du compte' }).click()
    await page.getByRole('menuitem', { name: 'Déconnexion' }).click()
    await page.waitForURL('**/login', { timeout: 5000 })

    await page.assertPath('/login')
  })
})
