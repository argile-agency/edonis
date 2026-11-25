import sanitizeHtml from 'sanitize-html'

/**
 * Teacher-authored page HTML (UI-SPEC S8 « Stored HTML contract », D-11). One allow-list serves
 * the save path and the learner render path; the description profile is narrower (S5).
 * Pasted or legacy markup never reaches a learner with scripts, handlers, foreign frames,
 * free classes (the app's own utilities include fixed/inset-0/z-50) or free colours.
 */

export type RichProfile = 'page' | 'description'
export type RichMode = 'save' | 'render'

export const PALETTE_KEYS = ['emphasis', 'info', 'success', 'warning', 'danger', 'subtle'] as const
export const CALLOUTS = {
  key: 'À retenir',
  warning: 'Attention',
  example: 'Exemple',
  tip: 'Conseil',
} as const
export const CODE_LANGUAGES = [
  'plaintext',
  'html',
  'css',
  'javascript',
  'typescript',
  'json',
  'python',
  'java',
  'c',
  'cpp',
  'csharp',
  'php',
  'sql',
  'bash',
  'yaml',
  'markdown',
] as const

export const PAGE_IMAGE_SRC = /^\/courses\/(\d+)\/images\/(\d+)$/
export const VIDEO_SRC =
  /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}$|^https:\/\/player\.vimeo\.com\/video\/\d+(\?h=[0-9a-f]+)?$/

/** Render-only passes applied after sanitizing, in order (06-16 appends code highlighting). */
export const renderPasses: Array<(html: string) => string> = []

const PALETTE = PALETTE_KEYS.join('|')
const CALLOUT_KIND = /(?:^|\s)ed-callout-(key|warning|example|tip)(?:\s|$)/
const VIDEO_BOX = /(?:^|\s)ed-video(?:\s|$)/
const CALLOUT_BOX = /(?:^|\s)ed-callout(?:\s|$)/
const COLOR_CLASS = new RegExp(`(?:^|\\s)ed-color-(?:${PALETTE})(?:\\s|$)`)
const MARK_CLASS = new RegExp(`(?:^|\\s)ed-mark-(?:${PALETTE})(?:\\s|$)`)
const HEADINGS: Record<string, string> = { h1: 'h2', h5: 'h4', h6: 'h4' }

const PAGE_TAGS = [
  'p',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  'hr',
  'pre',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'div',
  'img',
  'iframe',
  'br',
  'strong',
  'em',
  'u',
  's',
  'code',
  'a',
  'span',
  'mark',
]
const NOT_IN_DESCRIPTION = new Set([
  'img',
  'iframe',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'pre',
  'div',
  'hr',
])

const classes = (value: string | undefined) => (value ?? '').split(/\s+/).filter(Boolean)

/** http(s), mailto or a single leading `/`; browsers ignore control chars and read `/\` as `//`. */
function safeHref(href: string): boolean {
  // eslint-disable-next-line no-control-regex -- control chars are exactly what browsers skip
  const v = href.replace(/[\x00-\x20]/g, '')
  return /^(?:https?:|mailto:)/i.test(v) || /^\/(?![/\\])/.test(v)
}

function heading(tagName: string, attribs: sanitizeHtml.Attributes) {
  return { tagName: HEADINGS[tagName], attribs }
}

type OpenTagHook = (tag: string, attribs: sanitizeHtml.Attributes) => void

function run(html: string, profile: RichProfile, onTag?: OpenTagHook): string {
  // Raw open-element stack: frames have no parent pointer, and an iframe is kept only directly
  // inside div.ed-video. Fresh for each call since the report sanitizes twice.
  const open: Array<{ tag: string; videoBox: boolean }> = []
  return sanitizeHtml(html, {
    allowedTags:
      profile === 'page' ? PAGE_TAGS : PAGE_TAGS.filter((t) => !NOT_IN_DESCRIPTION.has(t)),
    allowedAttributes: {
      a: ['href'],
      img: ['src', 'alt', 'width', 'height'],
      iframe: ['src', 'title', 'allowfullscreen'],
      th: ['scope', 'colspan', 'rowspan'],
      td: ['colspan', 'rowspan'],
      div: ['class', 'role', 'aria-label'],
      span: ['class'],
      mark: ['class'],
      code: ['class'],
      p: ['style'],
      h2: ['style'],
      h3: ['style'],
      h4: ['style'],
    },
    allowedClasses: {
      span: [new RegExp(`^ed-color-(?:${PALETTE})$`)],
      mark: [new RegExp(`^ed-mark-(?:${PALETTE})$`)],
      div: ['ed-callout', /^ed-callout-(?:key|warning|example|tip)$/, 'ed-video'],
      code: [new RegExp(`^language-(?:${CODE_LANGUAGES.join('|')})$`)],
    },
    allowedStyles: Object.fromEntries(
      ['p', 'h2', 'h3', 'h4'].map((t) => [t, { 'text-align': [/^(?:center|right)$/] }])
    ),
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: [] },
    allowProtocolRelative: false,
    allowedIframeHostnames: ['www.youtube-nocookie.com', 'player.vimeo.com'],
    allowIframeRelativeUrls: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      h1: heading,
      h5: heading,
      h6: heading,
      a: (tagName, attribs) => {
        const { href, ...rest } = attribs
        return { tagName, attribs: href !== undefined && safeHref(href) ? attribs : rest }
      },
      div: (tagName, attribs) => {
        const { role, 'aria-label': label, ...rest } = attribs
        const kind = CALLOUT_KIND.exec(attribs.class ?? '')?.[1] as
          keyof typeof CALLOUTS | undefined
        return {
          tagName,
          attribs: kind ? { ...attribs, 'role': 'note', 'aria-label': CALLOUTS[kind] } : rest,
        }
      },
    },
    onOpenTag: (tag, attribs) => {
      onTag?.(tag, attribs)
      open.push({ tag, videoBox: tag === 'div' && VIDEO_BOX.test(attribs.class ?? '') })
    },
    onCloseTag: () => {
      open.pop()
    },
    // frame.attribs.class is the raw value here: sanitize-html filters classes only in the output.
    exclusiveFilter: (frame) => {
      const cls = frame.attribs.class ?? ''
      switch (frame.tag) {
        case 'img':
          return !PAGE_IMAGE_SRC.test(frame.attribs.src ?? '')
        case 'iframe':
          // onCloseTag already popped the iframe: the top of the stack is its parent
          return !VIDEO_SRC.test(frame.attribs.src ?? '') || !open.at(-1)?.videoBox
        case 'div':
          if (VIDEO_BOX.test(cls)) return frame.mediaChildren.length === 0
          return CALLOUT_BOX.test(cls) && CALLOUT_KIND.test(cls) ? false : 'excludeTag'
        case 'span':
          return COLOR_CLASS.test(cls) ? false : 'excludeTag'
        case 'mark':
          return MARK_CLASS.test(cls) ? false : 'excludeTag'
        default:
          return false
      }
    },
  })
}

/**
 * Multiset of what a teacher would recognise as removed (UI-SPEC S4 labels). Unwrapped
 * span/mark/div and the ed-video box lose no content, so they are not counted themselves.
 */
function inventory(html: string, profile: RichProfile) {
  const bag = new Map<string, number>()
  const add = (k: string) => bag.set(k, (bag.get(k) ?? 0) + 1)
  const out = run(html, profile, (rawTag, attrs) => {
    const tag = HEADINGS[rawTag] ?? rawTag
    const videoBox = tag === 'div' && VIDEO_BOX.test(attrs.class ?? '')
    if (tag === 'img') add('image non autorisée')
    else if (tag === 'iframe') {
      const src = attrs.src ?? ''
      const host = URL.canParse(src) ? new URL(src).hostname : ''
      add(host ? `vidéo non autorisée (${host})` : 'vidéo non autorisée')
    } else if (!['span', 'mark', 'div'].includes(tag)) add(`balise ${tag}`)
    for (const [name, value] of Object.entries(attrs)) {
      const attr = name.toLowerCase()
      if (attr.startsWith('on')) add(`attribut ${attr}`)
      // eslint-disable-next-line no-control-regex -- leading control chars hide a scheme
      const scheme = /^[\x00-\x20]*(javascript|data|vbscript):/i.exec(value)?.[1]
      if ((attr === 'href' || attr === 'src') && scheme) add(`lien ${scheme.toLowerCase()}:`)
      if (attr === 'style') {
        for (const decl of value.split(';')) {
          const prop = decl.split(':')[0]?.trim().toLowerCase()
          if (prop) add(`style ${prop}`)
        }
      }
      if (attr === 'class' && !videoBox) for (const c of classes(value)) add(`classe ${c}`)
    }
  })
  return { out, bag }
}

function renderOnly(html: string): string {
  return html
    .replace(/<img /g, '<img loading="lazy" ')
    .replace(
      /<iframe /g,
      '<iframe loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; picture-in-picture" '
    )
    .replace(
      /(<iframe [^>]*src="https:\/\/player\.vimeo\.com\/video\/\d+)(\?h=[0-9a-f]+)?"/g,
      (_, start: string, hash?: string) => `${start}${hash ? `${hash}&amp;dnt=1` : '?dnt=1'}"`
    )
    .replace(/<pre>/g, '<pre tabindex="0">')
    .replace(
      /<table>/g,
      '<div class="ed-table" tabindex="0" role="region" aria-label="Tableau"><table>'
    )
    .replace(/<\/table>/g, '</table></div>')
}

/**
 * Passes, in order: (1) sanitize with the shared options; VIDEO_SRC and PAGE_IMAGE_SRC run on
 * the stored values. (2) Render mode only: a string post-pass adds the render attributes (not
 * via transformTags, whose output is filtered again and whose Vimeo `dnt=1` would fail
 * VIDEO_SRC); safe because sanitize-html escapes `<`, `>` and `"` in text and attributes.
 * (3) Render mode only: renderPasses.
 */
export function sanitizeRich(
  html: string,
  profile: RichProfile,
  mode: RichMode
): { html: string; removed: string[] } {
  // Report = inventory of the input minus inventory of the output, so it never restates the rules
  const { out: clean, bag: before } = inventory(html, profile)
  const { bag: after } = inventory(clean, profile)
  const removed = [...before]
    .filter(([label, count]) => count > (after.get(label) ?? 0))
    .map(([label]) => label)
  if (mode === 'save') return { html: clean, removed }
  return { html: renderPasses.reduce((h, pass) => pass(h), renderOnly(clean)), removed }
}

/** « 7 éléments retirés : a, b, c, d, e et 2 autre(s) » (UI-SPEC S4: at most 5 labels). */
export function formatRemoved(labels: string[]): string {
  const n = labels.length
  const head = `${n} ${n > 1 ? 'éléments retirés' : 'élément retiré'} : ${labels.slice(0, 5).join(', ')}`
  return n > 5 ? `${head} et ${n - 5} autre(s)` : head
}

/**
 * Whether sanitized page HTML shows nothing: no text and no image, video, rule or table.
 * Only for `sanitizeRich` output, where a tag regex is reliable.
 */
export function isEmptyRich(html: string): boolean {
  if (/<(img|iframe|hr|table)\b/i.test(html)) return false
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;|\s/g, '') === ''
}

/** A page description as stored (PAGE-06): description profile, empty → null, not sent stays undefined. */
export function saveDescription(text: string | null | undefined): string | null | undefined {
  if (text === undefined || text === null) return text
  const html = sanitizeRich(text, 'description', 'save').html
  return isEmptyRich(html) ? null : html
}

/** Merges removal reports, keeping first-occurrence order without duplicates. */
export function mergeRemoved(...lists: string[][]): string[] {
  return [...new Set(lists.flat())]
}
