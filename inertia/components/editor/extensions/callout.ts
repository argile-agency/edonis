import { Node } from '@tiptap/core'

// Same names as CALLOUTS in app/helpers/rich_html.ts (D-09); the aria-label is the accessible name.
export const CALLOUT_KINDS = {
  key: 'À retenir',
  warning: 'Attention',
  example: 'Exemple',
  tip: 'Conseil',
} as const
export type CalloutKind = keyof typeof CALLOUT_KINDS

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    edCallout: { setEdCallout: (kind: CalloutKind) => ReturnType; unsetEdCallout: () => ReturnType }
  }
}

const kindOf = (el: HTMLElement): CalloutKind | null => {
  const kind = [...el.classList].find((c) => c.startsWith('ed-callout-'))?.slice(11)
  return kind && kind in CALLOUT_KINDS ? (kind as CalloutKind) : null
}

export const EdCallout = Node.create({
  name: 'edCallout',
  group: 'block',
  content: '(paragraph|bulletList|orderedList)+',
  defining: true,

  addAttributes() {
    return { kind: { default: 'key', parseHTML: kindOf, rendered: false } }
  },

  parseHTML() {
    return [{ tag: 'div.ed-callout', getAttrs: (el) => (kindOf(el) ? null : false) }]
  },

  renderHTML({ node }) {
    const kind = node.attrs.kind as CalloutKind
    return [
      'div',
      {
        'class': `ed-callout ed-callout-${kind}`,
        'role': 'note',
        'aria-label': CALLOUT_KINDS[kind],
      },
      0,
    ]
  },

  addCommands() {
    return {
      setEdCallout:
        (kind) =>
        ({ commands, editor }) =>
          editor.isActive(this.name)
            ? commands.updateAttributes(this.name, { kind })
            : commands.wrapIn(this.name, { kind }),
      unsetEdCallout:
        () =>
        ({ commands }) =>
          commands.lift(this.name),
    }
  },
})
