import { test } from '@japa/runner'
import { CALLOUTS, PALETTE_KEYS, sanitizeRich } from '../../app/helpers/rich_html.js'
import { SHOWCASE_PAGE_HTML } from '../../app/helpers/showcase_sample.js'

test.group('showcase_sample - real render path', () => {
  test('the sanitizer removes nothing, on save and on render', ({ assert }) => {
    assert.deepEqual(sanitizeRich(SHOWCASE_PAGE_HTML, 'page', 'render').removed, [])
    assert.deepEqual(sanitizeRich(SHOWCASE_PAGE_HTML, 'page', 'save').removed, [])
  })

  test('the render is highlighted, wraps its table and keeps the code block focusable', ({
    assert,
  }) => {
    const { html } = sanitizeRich(SHOWCASE_PAGE_HTML, 'page', 'render')
    assert.include(html, 'hljs-')
    assert.include(html, 'ed-table')
    assert.include(html, 'ed-callout-key')
    assert.include(html, 'pre tabindex="0"')
  })

  test('every callout and palette key is shown', ({ assert }) => {
    const { html } = sanitizeRich(SHOWCASE_PAGE_HTML, 'page', 'render')
    for (const [key, name] of Object.entries(CALLOUTS)) {
      assert.include(html, `ed-callout-${key}`)
      assert.include(html, `aria-label="${name}"`)
    }
    for (const key of PALETTE_KEYS) {
      assert.include(html, `ed-color-${key}`)
      assert.include(html, `ed-mark-${key}`)
    }
  })

  test('the sample has no image, no iframe and no h2', ({ assert }) => {
    assert.notInclude(SHOWCASE_PAGE_HTML, '<img')
    assert.notInclude(SHOWCASE_PAGE_HTML, '<iframe')
    assert.notInclude(SHOWCASE_PAGE_HTML, '<h2')
  })
})
