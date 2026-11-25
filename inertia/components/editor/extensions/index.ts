import type { AnyExtension, Attributes } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Heading from '@tiptap/extension-heading'
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight'
import { createLowlight } from 'lowlight'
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
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
import { Table, TableCell, TableHeader, TableKit } from '@tiptap/extension-table'
import { Placeholder } from '@tiptap/extensions'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { isSafeLink } from '~/lib/safe_url'
import CodeBlockView from '../code-block-view'
import { EdColor, EdMark } from './palette'
import { EdCallout } from './callout'
import { EdVideo } from './video'

export type EditorVariant = 'full' | 'description'

// Every extension below emits only the UI-SPEC S8 stored HTML contract (D-11): anything else
// would come back as a cleaning report after each save (research Pitfall 2 and 9).

/** Keeps the listed attributes; the others are neither parsed nor rendered. */
function only(parent: Attributes | undefined, keep: string[]): Attributes {
  return Object.fromEntries(
    Object.entries(parent ?? {}).map(([name, attr]) => [
      name,
      keep.includes(name) ? attr : { ...attr, parseHTML: () => attr.default, rendered: false },
    ])
  )
}

// StarterKit children have no direct import (transitive packages): patch the built instances.
const STARTER_PATCHES: Record<string, Record<string, unknown>> = {
  // Pasted title/class/target/rel are dropped; href is the only contract attribute.
  link: {
    addAttributes(this: { parent?: () => Attributes }) {
      return only(this.parent?.(), ['href'])
    },
  },
  // <ol start/type> is outside the contract.
  orderedList: {
    addAttributes(this: { parent?: () => Attributes }) {
      return only(this.parent?.(), [])
    },
  },
  // Drops Mod-Alt-0 (AltGr on AZERTY, UI-SPEC S5).
  paragraph: { addKeyboardShortcuts: () => ({}) },
}

const Kit = StarterKit.extend({
  addExtensions() {
    return (this.parent?.() ?? []).map((ext: AnyExtension) =>
      STARTER_PATCHES[ext.name] ? (ext as any).extend(STARTER_PATCHES[ext.name]) : ext
    )
  },
})

const EdHeading = Heading.extend({
  parseHTML: () => [
    { tag: 'h1', attrs: { level: 2 } },
    { tag: 'h2', attrs: { level: 2 } },
    { tag: 'h3', attrs: { level: 3 } },
    { tag: 'h4', attrs: { level: 4 } },
    { tag: 'h5', attrs: { level: 4 } },
    { tag: 'h6', attrs: { level: 4 } },
  ],
  // No Ctrl+Alt heading shortcuts: the Style dropdown covers them (UI-SPEC S5).
  addKeyboardShortcuts: () => ({}),
})

// Same grammars as the server pass (app/helpers/code_highlight.ts); xml also answers to « html ».
// Lowlight colours through decorations, which are never serialized: stored HTML is unchanged.
const grammars = createLowlight({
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
})
// « Texte brut » (no language) stays uncoloured, as on the learner side: no auto-detection.
const lowlight = { ...grammars, highlightAuto: () => ({ type: 'root' as const, children: [] }) }

const EdCodeBlock = CodeBlockLowlight.extend({
  addKeyboardShortcuts() {
    const shortcuts = { ...this.parent?.() }
    delete shortcuts['Mod-Alt-c']
    return shortcuts
  },
  // Language picker (UI-SPEC S5, D-19).
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView)
  },
})

// « À gauche » is unsetTextAlign(): the contract stores center and right only.
const EdTextAlign = TextAlign.extend({
  addKeyboardShortcuts() {
    return {
      'Mod-Shift-l': () => this.editor.commands.unsetTextAlign(),
      'Mod-Shift-e': () => this.editor.commands.setTextAlign('center'),
      'Mod-Shift-r': () => this.editor.commands.setTextAlign('right'),
    }
  },
})

// Default output adds style="min-width…" and <colgroup>.
const EdTable = Table.extend({
  renderHTML: () => ['table', ['tbody', 0]],
})

// Cell alignment renders style="text-align" on th/td, colwidth comes from pasted colgroups.
const EdTableCell = TableCell.extend({
  addAttributes() {
    return only(this.parent?.(), ['colspan', 'rowspan'])
  },
})

const EdTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...only(this.parent?.(), ['colspan', 'rowspan']),
      scope: { default: null, parseHTML: (el) => el.getAttribute('scope') },
    }
  },
})

// Pasted remote images never load from third parties (D-12): only platform images parse.
const EdImage = Image.extend({
  parseHTML: () => [{ tag: 'img[src^="/courses/"]' }],
  addAttributes() {
    return only(this.parent?.(), ['src', 'alt', 'width', 'height'])
  },
})

export function buildExtensions(variant: EditorVariant, placeholder: string): AnyExtension[] {
  const full = variant === 'full'
  return [
    Kit.configure({
      heading: false,
      codeBlock: false,
      horizontalRule: full ? {} : false,
      link: {
        openOnClick: false,
        autolink: true,
        protocols: [],
        HTMLAttributes: { target: null, rel: null, class: null },
        isAllowedUri: (url) => isSafeLink(url) || /^mailto:/i.test(url),
      },
    }),
    EdHeading.configure({ levels: [2, 3, 4] }),
    EdTextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['center', 'right'] }),
    EdColor,
    EdMark,
    Placeholder.configure({ placeholder }),
    ...(full
      ? [
          EdCodeBlock.configure({
            lowlight,
            languageClassPrefix: 'language-',
            defaultLanguage: null,
            HTMLAttributes: {},
          }),
          TableKit.configure({ table: false, tableCell: false, tableHeader: false }),
          EdTable.configure({ resizable: false }),
          EdTableCell,
          EdTableHeader,
          EdImage.configure({ inline: false, allowBase64: false }),
          EdCallout,
          EdVideo,
        ]
      : []),
  ]
}
