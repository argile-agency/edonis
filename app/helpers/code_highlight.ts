import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import c from 'highlight.js/lib/languages/c'
import cpp from 'highlight.js/lib/languages/cpp'
import csharp from 'highlight.js/lib/languages/csharp'
import css from 'highlight.js/lib/languages/css'
import java from 'highlight.js/lib/languages/java'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import markdown from 'highlight.js/lib/languages/markdown'
import php from 'highlight.js/lib/languages/php'
import python from 'highlight.js/lib/languages/python'
import sql from 'highlight.js/lib/languages/sql'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'

/**
 * Render-only syntax colouring (D-19): hljs-* spans are added when a page is shown to learners,
 * never stored (the save allow-list has no hljs class), so learners download no highlighter.
 */

const GRAMMARS = {
  bash,
  c,
  cpp,
  csharp,
  css,
  java,
  javascript,
  json,
  markdown,
  php,
  python,
  sql,
  typescript,
  xml,
  yaml,
}
for (const [name, grammar] of Object.entries(GRAMMARS)) hljs.registerLanguage(name, grammar)
hljs.registerAliases('html', { languageName: 'xml' })

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
}

// Text-only blocks: a code element holding markup ([^<]* fails) is left as stored.
const CODE_BLOCK = /<pre tabindex="0"><code class="language-(\w+)">([^<]*)<\/code><\/pre>/g

export function highlightCodeBlocks(html: string): string {
  return html.replace(CODE_BLOCK, (whole, language: string, escaped: string) => {
    if (language === 'plaintext' || !hljs.getLanguage(language)) return whole
    const text = escaped.replace(/&(?:amp|lt|gt|quot|#39);/g, (e) => ENTITIES[e])
    // highlight.js escapes the text it returns, so the decoded `<` cannot become markup.
    const value = hljs.highlight(text, { language, ignoreIllegals: true }).value
    return `<pre tabindex="0"><code class="language-${language}">${value}</code></pre>`
  })
}
