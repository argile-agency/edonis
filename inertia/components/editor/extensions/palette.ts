import { Mark } from '@tiptap/core'

// Same keys as PALETTE_KEYS in app/helpers/rich_html.ts (D-07, D-08: class only, never an inline colour).
export const PALETTE = {
  emphasis: 'Mise en avant',
  info: 'Info',
  success: 'Succès',
  warning: 'Attention',
  danger: 'Danger',
  subtle: 'Discret',
} as const
export type PaletteKey = keyof typeof PALETTE

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    edColor: { setEdColor: (key: PaletteKey) => ReturnType; unsetEdColor: () => ReturnType }
    edMark: { setEdMark: (key: PaletteKey) => ReturnType; unsetEdMark: () => ReturnType }
  }
}

function paletteMark(name: 'edColor' | 'edMark', tag: 'span' | 'mark', prefix: string) {
  const keyOf = (el: HTMLElement): PaletteKey | null => {
    const key = [...el.classList].find((c) => c.startsWith(prefix))?.slice(prefix.length)
    return key && key in PALETTE ? (key as PaletteKey) : null
  }
  const suffix = name === 'edColor' ? 'EdColor' : 'EdMark'
  return Mark.create({
    name,
    addAttributes() {
      return {
        key: {
          default: null,
          parseHTML: keyOf,
          renderHTML: (attrs) => ({ class: `${prefix}${attrs.key}` }),
        },
      }
    },
    parseHTML() {
      return [{ tag, getAttrs: (el) => (keyOf(el) ? null : false) }]
    },
    renderHTML({ HTMLAttributes }) {
      return [tag, HTMLAttributes, 0]
    },
    addCommands() {
      return {
        [`set${suffix}`]:
          (key: PaletteKey) =>
          ({ commands }: { commands: any }) =>
            commands.setMark(this.name, { key }),
        [`unset${suffix}`]:
          () =>
          ({ commands }: { commands: any }) =>
            commands.unsetMark(this.name),
      }
    },
  })
}

export const EdColor = paletteMark('edColor', 'span', 'ed-color-')
export const EdMark = paletteMark('edMark', 'mark', 'ed-mark-')
