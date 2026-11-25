import { test } from '@japa/runner'
import { highlightCodeBlocks } from '../../app/helpers/code_highlight.js'
import { sanitizeRich } from '../../app/helpers/rich_html.js'

const block = (lang: string | null, text: string) =>
  `<pre tabindex="0"><code${lang ? ` class="language-${lang}"` : ''}>${text}</code></pre>`

test.group('code_highlight - render pass', () => {
  test('javascript tokens get hljs spans', ({ assert }) => {
    const out = highlightCodeBlocks(block('javascript', 'const a = 1;'))
    assert.include(out, '<span class="hljs-keyword">const</span>')
    assert.match(out, /^<pre tabindex="0"><code class="language-javascript">.*<\/code><\/pre>$/)
  })

  test('html goes through the xml grammar and entities stay escaped', ({ assert }) => {
    const out = highlightCodeBlocks(block('html', '&lt;b&gt;x &amp; &quot;y&quot;&lt;/b&gt;'))
    assert.include(out, 'hljs-tag')
    assert.include(out, '&lt;')
    assert.notInclude(out, '<b>')
    assert.notInclude(out, '<b ')
  })

  test('plaintext, no class and blocks containing markup stay unchanged', ({ assert }) => {
    for (const html of [
      block('plaintext', 'const a = 1;'),
      block(null, 'const a = 1;'),
      block('javascript', 'const <strong>a</strong> = 1;'),
    ]) {
      assert.equal(highlightCodeBlocks(html), html)
    }
  })

  test('save output never stores hljs classes, render output has them', ({ assert }) => {
    const stored = '<pre><code class="language-python">def f(): return 1</code></pre>'
    const pasted =
      '<pre><code class="language-python"><span class="hljs-keyword">def</span> f</code></pre>'
    assert.notInclude(sanitizeRich(stored, 'page', 'save').html, 'hljs-')
    assert.notInclude(sanitizeRich(pasted, 'page', 'save').html, 'hljs-')
    assert.include(sanitizeRich(stored, 'page', 'render').html, 'hljs-keyword')
  })
})
