import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Bookmark,
  BookOpenText,
  Check,
  ChevronDown,
  CodeXml,
  Film,
  Highlighter,
  ImagePlus,
  Italic,
  Lightbulb,
  Link,
  List,
  ListOrdered,
  MessageSquareQuote,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  SquareCode,
  Strikethrough,
  Table,
  TriangleAlert,
  Underline,
  Undo2,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '~/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { Separator } from '~/components/ui/separator'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '~/components/ui/tooltip'
import { cn } from '~/lib/utils'
import type { EditorVariant } from './extensions'
import { CALLOUT_KINDS, type CalloutKind } from './extensions/callout'
import { PALETTE, type PaletteKey } from './extensions/palette'

export type ToolbarDialog = 'link' | 'image' | 'video'

interface ToolbarProps {
  editor: Editor | null
  variant: EditorVariant
  surfaceId: string
  sourceMode: boolean
  onToggleSource: () => void
  onOpenDialog: (dialog: ToolbarDialog) => void
}

const STYLES = [
  { level: 0, label: 'Paragraphe', preview: 'text-base' },
  { level: 2, label: 'Titre 2', preview: 'text-2xl font-bold' },
  { level: 3, label: 'Titre 3', preview: 'text-xl font-bold' },
  { level: 4, label: 'Titre 4', preview: 'text-base font-bold' },
] as const

const CALLOUT_ICONS: Record<CalloutKind, LucideIcon> = {
  key: Bookmark,
  warning: TriangleAlert,
  example: BookOpenText,
  tip: Lightbulb,
}

const PALETTE_KEYS = Object.keys(PALETTE) as PaletteKey[]
const PRESSED = 'bg-muted text-foreground'

/** True when the first row of the table around the selection is made of header cells. */
function hasHeaderRow(editor: Editor): boolean {
  const { $from } = editor.state.selection
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d)
    if (node.type.name === 'table') return node.firstChild?.firstChild?.type.name === 'tableHeader'
  }
  return false
}

function snapshot(editor: Editor | null) {
  if (!editor) return null
  const heading = [2, 3, 4].find((level) => editor.isActive('heading', { level })) ?? 0
  return {
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
    heading,
    bold: editor.isActive('bold'),
    italic: editor.isActive('italic'),
    underline: editor.isActive('underline'),
    strike: editor.isActive('strike'),
    align: editor.isActive({ textAlign: 'center' })
      ? 'center'
      : editor.isActive({ textAlign: 'right' })
        ? 'right'
        : 'left',
    bulletList: editor.isActive('bulletList'),
    orderedList: editor.isActive('orderedList'),
    blockquote: editor.isActive('blockquote'),
    link: editor.isActive('link'),
    codeBlock: editor.isActive('codeBlock'),
    inTable: editor.isActive('table'),
    headerRow: editor.isActive('table') && hasHeaderRow(editor),
    inCallout: editor.isActive('edCallout'),
  }
}

interface MenuProps {
  id: string
  label: string
  trigger: ReactNode
  shortcut?: string
  triggerClass?: string
  children: ReactNode
  active: string
  disabled: boolean
  editor: Editor | null
  tip: (label: string, shortcut?: string) => string
}

/** Dropdown trigger + menu. Focus stays in the editor after a command, back on the trigger on Esc. */
function Menu({ id, label, trigger, shortcut, triggerClass, children, ...ctx }: MenuProps) {
  return (
    <DropdownMenu modal={false}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className={cn('h-9 gap-1 px-2', triggerClass)}
              data-tb={id}
              tabIndex={ctx.active === id ? 0 : -1}
              aria-label={label}
              aria-haspopup="menu"
              disabled={ctx.disabled}
            >
              {trigger}
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{ctx.tip(label, shortcut)}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="start"
        onCloseAutoFocus={(e) => {
          // A command moved focus into the editor: keep it there.
          if (ctx.editor?.isFocused) e.preventDefault()
        }}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default function Toolbar({
  editor,
  variant,
  surfaceId,
  sourceMode,
  onToggleSource,
  onOpenDialog,
}: ToolbarProps) {
  const state = useEditorState({ editor, selector: ({ editor: e }) => snapshot(e) })
  const rootRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState('undo')
  const [mod, setMod] = useState('Ctrl')
  const full = variant === 'full'

  // navigator is read after mount only (SSR-safe).
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod('⌘')
  }, [])

  const items = () =>
    [...(rootRef.current?.querySelectorAll<HTMLElement>('[data-tb]') ?? [])].filter(
      (el) => !(el as HTMLButtonElement).disabled
    )

  // Keeps one tab stop when the active item gets disabled (e.g. Rétablir, or source mode).
  useLayoutEffect(() => {
    const enabled = items()
    if (enabled.length && !enabled.some((el) => el.dataset.tb === active)) {
      setActive(enabled[0].dataset.tb!)
    }
  })

  const run = (fn: (e: Editor) => void) => () => editor && fn(editor)
  const chain = () => editor!.chain().focus()
  const disabled = sourceMode || !editor

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Keys from an open (portaled) menu bubble here through React: they belong to the menu.
    if (!e.currentTarget.contains(e.target as Node)) return
    if (e.key === 'Escape') {
      e.preventDefault()
      if (sourceMode) document.getElementById(`${surfaceId}-source`)?.focus()
      else editor?.commands.focus()
      return
    }
    const enabled = items()
    const at = enabled.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    const next =
      e.key === 'ArrowRight'
        ? enabled[(at + 1) % enabled.length]
        : e.key === 'ArrowLeft'
          ? enabled[(at - 1 + enabled.length) % enabled.length]
          : e.key === 'Home'
            ? enabled[0]
            : e.key === 'End'
              ? enabled[enabled.length - 1]
              : null
    if (!next) return
    e.preventDefault()
    next.focus()
  }

  const onFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    const key = (e.target as HTMLElement).dataset?.tb
    if (key) setActive(key)
  }

  const tip = (label: string, shortcut?: string) =>
    shortcut ? `${label} (${shortcut.replaceAll('Ctrl', mod)})` : label

  /** Icon button or toggle (pressed !== undefined). */
  const button = (
    key: string,
    label: string,
    Icon: LucideIcon,
    onClick: () => void,
    opts: { pressed?: boolean; shortcut?: string; disabled?: boolean } = {}
  ) => (
    <Tooltip key={key}>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn('size-9', opts.pressed && PRESSED)}
          data-tb={key}
          tabIndex={active === key ? 0 : -1}
          aria-label={label}
          aria-pressed={opts.pressed}
          disabled={opts.disabled ?? disabled}
          onClick={onClick}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{tip(label, opts.shortcut)}</TooltipContent>
    </Tooltip>
  )

  const item = (label: string, onSelect: () => void, extra?: ReactNode, className?: string) => (
    <DropdownMenuItem key={label} className={className} onSelect={onSelect}>
      {extra}
      {label}
    </DropdownMenuItem>
  )

  const swatch = (color: string) => (
    <span
      className="size-4 shrink-0 rounded-sm border"
      style={{ background: color }}
      aria-hidden="true"
    />
  )

  const menuProps = { active, disabled, editor, tip }
  const s = state
  const currentStyle = STYLES.find((st) => st.level === (s?.heading ?? 0))!
  const AlignIcon =
    s?.align === 'center' ? AlignCenter : s?.align === 'right' ? AlignRight : AlignLeft
  const sep = (key: string) => <Separator key={key} orientation="vertical" className="mx-1 h-6" />

  return (
    <TooltipProvider delayDuration={300}>
      {/* role="toolbar" is a composite widget: arrow keys move focus between its items. */}
      <div
        ref={rootRef}
        role="toolbar"
        aria-label="Mise en forme"
        aria-controls={surfaceId}
        className="sticky top-0 z-10 flex flex-wrap items-center gap-1 rounded-t-lg border-b bg-card p-1"
        onKeyDown={onKeyDown}
        onFocus={onFocus}
      >
        {button('undo', 'Annuler', Undo2, () => chain().undo().run(), {
          shortcut: 'Ctrl+Z',
          disabled: disabled || !s?.canUndo,
        })}
        {button('redo', 'Rétablir', Redo2, () => chain().redo().run(), {
          shortcut: 'Ctrl+Maj+Z / Ctrl+Y',
          disabled: disabled || !s?.canRedo,
        })}
        {sep('s1')}

        <Menu
          {...menuProps}
          id="style"
          label={`Style : ${currentStyle.label}`}
          trigger={<span className="truncate">{currentStyle.label}</span>}
          triggerClass="w-36 justify-between font-normal"
        >
          {STYLES.map((st) => (
            <DropdownMenuItem
              key={st.level}
              onSelect={run((e) =>
                st.level === 0
                  ? e.chain().focus().setParagraph().run()
                  : e.chain().focus().setHeading({ level: st.level }).run()
              )}
            >
              <Check
                className={cn('h-4 w-4', st.level !== currentStyle.level && 'invisible')}
                aria-hidden="true"
              />
              <span className={st.preview}>{st.label}</span>
            </DropdownMenuItem>
          ))}
        </Menu>
        {sep('s2')}

        {button('bold', 'Gras', Bold, () => chain().toggleBold().run(), {
          pressed: !!s?.bold,
          shortcut: 'Ctrl+B',
        })}
        {button('italic', 'Italique', Italic, () => chain().toggleItalic().run(), {
          pressed: !!s?.italic,
          shortcut: 'Ctrl+I',
        })}
        {button('underline', 'Souligné', Underline, () => chain().toggleUnderline().run(), {
          pressed: !!s?.underline,
          shortcut: 'Ctrl+U',
        })}
        {button('strike', 'Barré', Strikethrough, () => chain().toggleStrike().run(), {
          pressed: !!s?.strike,
          shortcut: 'Ctrl+Maj+S',
        })}
        <Menu
          {...menuProps}
          id="color"
          label="Couleur du texte"
          trigger={<Baseline className="h-4 w-4" aria-hidden="true" />}
        >
          {item(
            'Couleur par défaut',
            run((e) => e.chain().focus().unsetEdColor().run()),
            swatch('hsl(var(--foreground))')
          )}
          {PALETTE_KEYS.map((key) =>
            item(
              PALETTE[key],
              run((e) => e.chain().focus().setEdColor(key).run()),
              swatch(`hsl(var(--ed-${key}))`)
            )
          )}
        </Menu>
        <Menu
          {...menuProps}
          id="mark"
          label="Surlignage"
          trigger={<Highlighter className="h-4 w-4" aria-hidden="true" />}
        >
          {item(
            'Sans surlignage',
            run((e) => e.chain().focus().unsetEdMark().run()),
            swatch('transparent')
          )}
          {PALETTE_KEYS.map((key) =>
            item(
              PALETTE[key],
              run((e) => e.chain().focus().setEdMark(key).run()),
              swatch(`hsl(var(--ed-${key}-bg))`)
            )
          )}
        </Menu>
        {button('clear', 'Effacer la mise en forme', RemoveFormatting, () =>
          // Links are content, not formatting: they stay.
          chain()
            .unsetBold()
            .unsetItalic()
            .unsetUnderline()
            .unsetStrike()
            .unsetCode()
            .unsetEdColor()
            .unsetEdMark()
            .run()
        )}
        {sep('s3')}

        <Menu
          {...menuProps}
          id="align"
          label="Alignement"
          shortcut="Ctrl+Maj+L / E / R"
          trigger={<AlignIcon className="h-4 w-4" aria-hidden="true" />}
        >
          {item(
            'À gauche',
            run((e) => e.chain().focus().unsetTextAlign().run()),
            <AlignLeft aria-hidden="true" />
          )}
          {item(
            'Centré',
            run((e) => e.chain().focus().setTextAlign('center').run()),
            <AlignCenter aria-hidden="true" />
          )}
          {item(
            'À droite',
            run((e) => e.chain().focus().setTextAlign('right').run()),
            <AlignRight aria-hidden="true" />
          )}
        </Menu>
        {button('bullet', 'Liste à puces', List, () => chain().toggleBulletList().run(), {
          pressed: !!s?.bulletList,
          shortcut: 'Ctrl+Maj+8',
        })}
        {button(
          'ordered',
          'Liste numérotée',
          ListOrdered,
          () => chain().toggleOrderedList().run(),
          {
            pressed: !!s?.orderedList,
            shortcut: 'Ctrl+Maj+7',
          }
        )}
        {button('quote', 'Citation', Quote, () => chain().toggleBlockquote().run(), {
          pressed: !!s?.blockquote,
          shortcut: 'Ctrl+Maj+B',
        })}
        {full &&
          button('hr', 'Ligne de séparation', Minus, () => chain().setHorizontalRule().run())}
        {sep('s4')}

        {button('link', 'Lien', Link, () => onOpenDialog('link'), { shortcut: 'Ctrl+K' })}
        {full && button('image', 'Image', ImagePlus, () => onOpenDialog('image'))}
        {full && button('video', 'Vidéo', Film, () => onOpenDialog('video'))}
        {full && (
          <Menu
            {...menuProps}
            id="table"
            label="Tableau"
            trigger={<Table className="h-4 w-4" aria-hidden="true" />}
          >
            {!s?.inTable ? (
              item(
                'Insérer un tableau',
                run((e) =>
                  e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
                )
              )
            ) : (
              <>
                {item(
                  'Ajouter une ligne au-dessus',
                  run((e) => e.chain().focus().addRowBefore().run())
                )}
                {item(
                  'Ajouter une ligne en dessous',
                  run((e) => e.chain().focus().addRowAfter().run())
                )}
                {item(
                  'Ajouter une colonne à gauche',
                  run((e) => e.chain().focus().addColumnBefore().run())
                )}
                {item(
                  'Ajouter une colonne à droite',
                  run((e) => e.chain().focus().addColumnAfter().run())
                )}
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem
                  checked={!!s?.headerRow}
                  onSelect={run((e) => e.chain().focus().toggleHeaderRow().run())}
                >
                  Ligne d'en-tête
                </DropdownMenuCheckboxItem>
                <DropdownMenuSeparator />
                {item(
                  'Supprimer la ligne',
                  run((e) => e.chain().focus().deleteRow().run()),
                  undefined,
                  'text-destructive'
                )}
                {item(
                  'Supprimer la colonne',
                  run((e) => e.chain().focus().deleteColumn().run()),
                  undefined,
                  'text-destructive'
                )}
                {item(
                  'Supprimer le tableau',
                  run((e) => e.chain().focus().deleteTable().run()),
                  undefined,
                  'text-destructive'
                )}
              </>
            )}
          </Menu>
        )}
        {full &&
          button('code', 'Bloc de code', SquareCode, () => chain().toggleCodeBlock().run(), {
            pressed: !!s?.codeBlock,
          })}
        {full && (
          <Menu
            {...menuProps}
            id="callout"
            label="Encadré"
            trigger={<MessageSquareQuote className="h-4 w-4" aria-hidden="true" />}
          >
            {(Object.keys(CALLOUT_KINDS) as CalloutKind[]).map((kind) => {
              const Icon = CALLOUT_ICONS[kind]
              return item(
                CALLOUT_KINDS[kind],
                run((e) => e.chain().focus().setEdCallout(kind).run()),
                <Icon aria-hidden="true" />
              )
            })}
            {s?.inCallout && (
              <>
                <DropdownMenuSeparator />
                {item(
                  "Retirer l'encadré",
                  run((e) => e.chain().focus().unsetEdCallout().run())
                )}
              </>
            )}
          </Menu>
        )}
        {sep('s5')}

        {button('source', 'Source HTML', CodeXml, onToggleSource, {
          pressed: sourceMode,
          disabled: !editor,
        })}
      </div>
    </TooltipProvider>
  )
}
