import { test } from '@japa/runner'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Every `inertia.render('x')` on the server must have `inertia/pages/x.tsx`: a missing file
 * is a 500 that no other test sees unless it visits the page in a browser.
 */

// shortcut: the category edit page was never built (linked from the categories list), build it then empty this list
const KNOWN_MISSING = ['admin/categories/edit']

function tsFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return tsFiles(path)
    return path.endsWith('.ts') ? [path] : []
  })
}

test.group('inertia render targets', () => {
  test('every rendered page has its file', ({ assert }) => {
    const targets = new Set(
      tsFiles('app').flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(/inertia\.render\(\s*'([^']+)'/g)].map((m) => m[1])
      )
    )
    assert.isAbove(targets.size, 30)

    const missing = [...targets].filter((page) => !existsSync(`inertia/pages/${page}.tsx`))
    assert.deepEqual(missing.sort(), KNOWN_MISSING)
  })
})
