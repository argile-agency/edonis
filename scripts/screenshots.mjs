// Screenshot library for docs and promotion: docs/screenshots/{clair,sombre}/<name>.png
// Run through scripts/screenshots.sh (fresh seeded DB). Usage: node scripts/screenshots.mjs <baseUrl>
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const base = process.argv[2]
if (!base) throw new Error('usage: node scripts/screenshots.mjs <baseUrl>')
const out = new URL('../docs/screenshots/', import.meta.url).pathname

// [file name, url, account (null = visitor)]; ids match the demo seeders on a fresh database
const PAGES = [
  ['accueil', '/', null],
  ['connexion', '/login', null],
  ['inscription', '/register', null],
  ['vitrine-design-system', '/showcase', null],
  ['a-propos', '/about', null],
  ['apprenant-tableau-de-bord', '/dashboard', 'student'],
  ['apprenant-catalogue', '/courses', 'student'],
  ['apprenant-page-cours', '/courses/1', 'student'],
  ['apprenant-lecteur', '/courses/1/learn', 'student'],
  ['apprenant-plan-du-cours', '/courses/1/outline', 'student'],
  ['apprenant-notes', '/grades', 'student'],
  ['enseignant-tableau-de-bord', '/dashboard', 'teacher'],
  ['constructeur-de-cours', '/courses/1/builder', 'admin'],
  ['enseignant-evaluations', '/evaluations', 'teacher'],
  ['admin-tableau-de-bord', '/dashboard', 'admin'],
  ['admin-administration', '/admin', 'admin'],
  ['admin-utilisateurs', '/admin/users', 'admin'],
  ['admin-cours', '/admin/courses', 'admin'],
  ['admin-reglages', '/admin/settings', 'admin'],
]
const THEMES = { clair: 'light', sombre: 'dark' }

const browser = await chromium.launch()
const sessions = {}
async function session(account) {
  if (!account) return undefined
  if (sessions[account]) return sessions[account]
  const ctx = await browser.newContext()
  const p = await ctx.newPage()
  await p.goto(base + '/login')
  await p.locator('input[type="email"]').fill(`${account}@edonis.test`)
  await p.locator('input[type="password"]').fill('password')
  await Promise.all([p.waitForURL('**/dashboard'), p.locator('button[type="submit"]').click()])
  sessions[account] = await ctx.storageState()
  await ctx.close()
  return sessions[account]
}

let failed = 0
for (const [folder, theme] of Object.entries(THEMES)) {
  mkdirSync(out + folder, { recursive: true })
  for (const [name, url, account] of PAGES) {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      colorScheme: theme,
      reducedMotion: 'reduce',
      storageState: await session(account),
    })
    await ctx.addInitScript((t) => localStorage.setItem('edonis-ui-theme', t), theme)
    const page = await ctx.newPage()
    const res = await page.goto(base + url)
    await page.waitForLoadState('networkidle')
    if (!res || res.status() >= 400) {
      failed++
      process.stderr.write(`${res?.status()} ${url} (${account ?? 'visiteur'})\n`)
    } else {
      await page.screenshot({ path: `${out}${folder}/${name}.png` })
    }
    await ctx.close()
  }
}
await browser.close()
process.exit(failed ? 1 : 0)
