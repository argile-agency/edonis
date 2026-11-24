import { test } from '@japa/runner'
import { readFile } from 'node:fs/promises'
import { formatRemoved, sanitizeRich } from '../../app/helpers/rich_html.js'

const fixture = () =>
  readFile(new URL('../fixtures/rich_html_contract.html', import.meta.url), 'utf8')
const save = (html: string) => sanitizeRich(html, 'page', 'save')

test.group('rich_html - stored contract', () => {
  test('the contract fixture passes the save profile unchanged and idempotently', async ({
    assert,
  }) => {
    const html = await fixture()
    const once = save(html)
    assert.equal(once.html, html)
    assert.deepEqual(once.removed, [])
    assert.equal(save(once.html).html, once.html)
  })

  test('script, handlers and javascript: links are removed and reported', ({ assert }) => {
    const { html, removed } = save(
      '<script>alert(1)</script><img src="/courses/1/images/2" alt="" onerror="x()">' +
        '<a href="javascript:alert(1)">x</a>'
    )
    for (const bad of ['<script', 'onerror', 'javascript:', 'alert']) assert.notInclude(html, bad)
    assert.include(html, '<img src="/courses/1/images/2" alt="" />')
    assert.deepEqual(removed, ['balise script', 'attribut onerror', 'lien javascript:'])
  })

  test('protocol-relative and backslash links, data: images and foreign frames go', ({
    assert,
  }) => {
    for (const href of [
      '//evil.example',
      '/\\evil.example',
      ' //evil.example',
      '/\t/evil.example',
    ]) {
      assert.equal(save(`<a href="${href}">x</a>`).html, '<a>x</a>', href)
    }
    assert.equal(save('<a href="/courses/2">x</a>').html, '<a href="/courses/2">x</a>')

    const data = save('<p><img src="data:image/png;base64,AAAA" alt="" /></p>')
    assert.equal(data.html, '<p></p>')
    assert.include(data.removed, 'image non autorisée')
    assert.include(data.removed, 'lien data:')

    const frame = save('<iframe src="https://evil.example/x"></iframe>')
    assert.equal(frame.html, '')
    assert.deepEqual(frame.removed, ['vidéo non autorisée (evil.example)'])

    const box = save('<div class="ed-video"><iframe src="https://evil.example/x"></iframe></div>')
    assert.equal(box.html, '')
    assert.deepEqual(box.removed, ['vidéo non autorisée (evil.example)'])

    const loose = save(
      '<p><iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"></iframe></p>'
    )
    assert.equal(loose.html, '<p></p>')
  })

  test('free classes and styles are dropped and reported', ({ assert }) => {
    const span = save('<span style="color:red" class="fixed inset-0 z-50">t</span>')
    assert.equal(span.html, 't')
    assert.deepEqual(span.removed, ['style color', 'classe fixed', 'classe inset-0', 'classe z-50'])

    const left = save('<p style="text-align:left">a</p>')
    assert.equal(left.html, '<p>a</p>')
    assert.deepEqual(left.removed, ['style text-align'])
  })

  test('headings outside h2-h4 are mapped silently', ({ assert }) => {
    const { html, removed } = save('<h1>a</h1><h5>b</h5><h6>c</h6>')
    assert.equal(html, '<h2>a</h2><h4>b</h4><h4>c</h4>')
    assert.deepEqual(removed, [])
  })

  test('callout labels follow the kind class', ({ assert }) => {
    assert.equal(
      save('<div class="ed-callout ed-callout-tip" aria-label="Faux"><p>a</p></div>').html,
      '<div class="ed-callout ed-callout-tip" aria-label="Conseil" role="note"><p>a</p></div>'
    )
  })

  test('images outside the course image route are removed', ({ assert }) => {
    for (const src of ['/uploads/a.png', 'https://x.test/a.png', '/courses/1/images/2/../../x']) {
      const { html, removed } = save(`<p><img src="${src}" alt="" /></p>`)
      assert.equal(html, '<p></p>', src)
      assert.deepEqual(removed, ['image non autorisée'], src)
    }
  })

  test('the description profile keeps text-level markup only', ({ assert }) => {
    const { html } = sanitizeRich(
      '<p><strong>a</strong></p><img src="/courses/1/images/2" alt="" />' +
        '<div class="ed-video"><iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"></iframe></div>' +
        '<table><tbody><tr><td>t</td></tr></tbody></table><pre><code>c</code></pre><hr />' +
        '<div class="ed-callout ed-callout-key"><p>gardé</p></div>',
      'description',
      'save'
    )
    assert.equal(html, '<p><strong>a</strong></p>t<code>c</code><p>gardé</p>')
  })
})

test.group('rich_html - render mode', () => {
  test('render adds the render-only attributes, save never does', async ({ assert }) => {
    const html = await fixture()
    const { html: out } = sanitizeRich(html, 'page', 'render')
    assert.include(out, '<img loading="lazy" src="/courses/1/images/2"')
    assert.include(
      out,
      '<iframe loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; picture-in-picture" src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"'
    )
    assert.include(out, 'src="https://player.vimeo.com/video/76979871?h=8272103f6e&amp;dnt=1"')
    assert.include(out, '<pre tabindex="0"><code')
    assert.include(
      out,
      '<div class="ed-table" tabindex="0" role="region" aria-label="Tableau"><table>'
    )
    assert.include(out, '</table></div>')

    const { html: saved } = save(html)
    for (const only of ['loading=', 'referrerpolicy', 'allow="', 'tabindex', 'ed-table', 'dnt=1']) {
      assert.notInclude(saved, only)
    }
  })

  test('vimeo without a hash gets ?dnt=1', ({ assert }) => {
    const { html } = sanitizeRich(
      '<div class="ed-video"><iframe src="https://player.vimeo.com/video/1"></iframe></div>',
      'page',
      'render'
    )
    assert.include(html, 'src="https://player.vimeo.com/video/1?dnt=1"')
  })
})

test.group('rich_html - formatRemoved', () => {
  test('caps the list at five labels', ({ assert }) => {
    assert.equal(
      formatRemoved(['a', 'b', 'c', 'd', 'e', 'f', 'g']),
      '7 éléments retirés : a, b, c, d, e et 2 autre(s)'
    )
    assert.equal(formatRemoved(['a']), '1 élément retiré : a')
    assert.equal(formatRemoved(['a', 'b']), '2 éléments retirés : a, b')
  })
})
