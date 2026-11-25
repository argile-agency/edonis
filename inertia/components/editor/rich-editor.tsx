import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import { EditorState, TextSelection } from '@tiptap/pm/state'
import { cn } from '~/lib/utils'
import { buildExtensions, type EditorVariant } from './extensions'
import SourceMode, { compactHtml, prettyHtml } from './source-mode'
import Toolbar from './toolbar'
import LinkDialog from './dialogs/link-dialog'
import VideoDialog from './dialogs/video-dialog'
import ImageDialog from './dialogs/image-dialog'

/**
 * Client-only rich editor (UI-SPEC S4–S6). Consumers lazy-load it:
 *   const RichEditor = lazy(() => import('~/components/editor/rich-editor'))
 *   <Suspense fallback={<EditorSkeleton variant=… />}><RichEditor … /></Suspense>
 * so learners never download Tiptap and SSR renders the skeleton.
 */

export type EditorDialog = 'link' | 'image' | 'video' | null

export interface RichEditorHandle {
  /** Visual mode: the editor HTML. Source mode: the textarea as typed (S6, the server cleans it). */
  getHTML(): string
  /** Replaces the content (e.g. the cleaned HTML after a save). Source mode shows it in the textarea. */
  setHTML(html: string, opts?: { clearHistory?: boolean }): void
  /** The current content becomes the clean baseline. */
  markSaved(): void
  focus(): void
  isSourceMode(): boolean
}

export interface RichEditorProps {
  id: string
  initialHtml: string
  variant: EditorVariant
  /** « Contenu de la page » or « Description » */
  ariaLabel: string
  /** « Commencez à rédiger la page… » or « Décrivez la page en une ou deux phrases… » */
  placeholder: string
  /** Read by the image dialog (06-08). */
  courseId?: number
  imageMaxMb?: number
  onDirtyChange?: (dirty: boolean) => void
  onSaveShortcut?: () => void
  minHeightClass?: string
}

const hasText = (html: string | undefined) =>
  !!html && !!new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim()

const imageFileOf = (files: FileList | undefined | null) =>
  [...(files ?? [])].find((f) => f.type.startsWith('image/')) ?? null

const RichEditor = forwardRef<RichEditorHandle, RichEditorProps>(function RichEditor(props, ref) {
  const { id, initialHtml, variant, ariaLabel, placeholder, onDirtyChange, onSaveShortcut } = props
  const { courseId, imageMaxMb } = props
  const minHeightClass =
    props.minHeightClass ?? (variant === 'full' ? 'min-h-[320px]' : 'min-h-[120px]')

  const [source, setSource] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  // Read by the toolbar and the dialogs mounted in 06-08.
  const [dialog, setDialog] = useState<EditorDialog>(null)
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null)
  const savedRef = useRef('')
  const sourceRef = useRef<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  sourceRef.current = source

  const full = variant === 'full'
  // Uploads need a course: without one, pasted or dropped files fall through to the default.
  const images = full && courseId !== undefined
  const openImageWith = (file: File | null) => {
    if (!images || !file) return false
    setPendingImageFile(file)
    setDialog('image')
    return true
  }

  const editor = useEditor({
    extensions: buildExtensions(variant, placeholder),
    content: initialHtml,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        'id': id,
        'class': cn('ed-content p-6', minHeightClass),
        'role': 'textbox',
        'aria-multiline': 'true',
        'aria-label': ariaLabel,
        'aria-describedby': `${id}-help`,
      },
      // A pasted or dropped image file opens the image dialog so alt text is still asked (D-13).
      // Office apps put a picture of the selection next to its HTML: text wins over the file.
      handlePaste: (_view, event) =>
        !hasText(event.clipboardData?.getData('text/html')) &&
        openImageWith(imageFileOf(event.clipboardData?.files)),
      handleDrop: (view, event) => {
        const file = imageFileOf(event.dataTransfer?.files)
        if (!images || !file) return false
        // The image lands where it was dropped.
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY })
        if (at) {
          const { state } = view
          view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(at.pos))))
        }
        return openImageWith(file)
      },
    },
    onCreate: ({ editor: e }) => {
      savedRef.current = e.getHTML()
    },
    onUpdate: ({ editor: e }) => setDirty(e.getHTML() !== savedRef.current),
  })

  const currentHtml = useCallback(
    () => (sourceRef.current !== null ? compactHtml(sourceRef.current) : (editor?.getHTML() ?? '')),
    [editor]
  )
  const refreshDirty = () => {
    setDirty(currentHtml() !== savedRef.current)
  }

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])
  useEffect(refreshDirty, [source])

  const setContent = useCallback(
    (html: string, clearHistory: boolean) => {
      if (!editor) return
      editor.commands.setContent(html, { emitUpdate: false })
      if (clearHistory) {
        const { state } = editor
        editor.view.updateState(
          EditorState.create({ doc: state.doc, plugins: state.plugins, selection: state.selection })
        )
      }
    },
    [editor]
  )

  // S7: on close, focus goes back to the editor at the insertion point (the selection is kept).
  const closeDialog = () => {
    setDialog(null)
    setPendingImageFile(null)
    requestAnimationFrame(() => editor?.commands.focus())
  }

  const focusToolbar = () =>
    rootRef.current?.querySelector<HTMLElement>('[role="toolbar"] [tabindex="0"]')?.focus()

  const toggleSource = useCallback(() => {
    if (!editor) return
    if (sourceRef.current === null) {
      setSource(prettyHtml(editor.getHTML()))
    } else {
      // Back to visual: the textarea goes through the schema; what it cannot hold is dropped (S6).
      // Sanitizer output is not schema-stable (<br />, text-align spacing): a clean source stays clean.
      const wasClean = compactHtml(sourceRef.current) === savedRef.current
      setContent(sourceRef.current, false)
      if (wasClean) savedRef.current = editor.getHTML()
      setSource(null)
      requestAnimationFrame(() => editor.commands.focus())
    }
  }, [editor, setContent])

  useImperativeHandle(
    ref,
    () => ({
      getHTML: () => sourceRef.current ?? editor?.getHTML() ?? '',
      setHTML: (html, opts) => {
        setContent(html, opts?.clearHistory ?? false)
        if (sourceRef.current !== null) {
          // Sync now: markSaved() usually follows in the same tick.
          sourceRef.current = prettyHtml(html)
          setSource(sourceRef.current)
        }
        refreshDirty()
      },
      markSaved: () => {
        savedRef.current = currentHtml()
        setDirty(false)
      },
      focus: () =>
        sourceRef.current !== null
          ? document.getElementById(`${id}-source`)?.focus()
          : editor?.commands.focus(),
      isSourceMode: () => sourceRef.current !== null,
    }),
    [editor, id, setContent, currentHtml]
  )

  // Ctrl/Cmd+S saves, Ctrl/Cmd+K opens the link dialog, Alt+F10 reaches the toolbar (UI-SPEC S5). Native listener: the wrapper is not a widget.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        onSaveShortcut?.()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (sourceRef.current === null) setDialog('link')
      } else if (e.altKey && e.key === 'F10') {
        e.preventDefault()
        focusToolbar()
      }
    }
    root.addEventListener('keydown', onKey)
    return () => root.removeEventListener('keydown', onKey)
  }, [onSaveShortcut])

  return (
    <div ref={rootRef}>
      <div className="rounded-lg border bg-card">
        <Toolbar
          editor={editor}
          variant={variant}
          surfaceId={id}
          sourceMode={source !== null}
          onToggleSource={toggleSource}
          onOpenDialog={setDialog}
        />
        {editor && dialog === 'link' && <LinkDialog editor={editor} onClose={closeDialog} />}
        {editor && images && dialog === 'image' && (
          <ImageDialog
            editor={editor}
            courseId={courseId}
            imageMaxMb={imageMaxMb}
            initialFile={pendingImageFile}
            onClose={closeDialog}
          />
        )}
        {editor && full && dialog === 'video' && (
          <VideoDialog editor={editor} onClose={closeDialog} />
        )}
        {source !== null && (
          <SourceMode id={id} value={source} onChange={setSource} minHeightClass={minHeightClass} />
        )}
        {/* Kept mounted in source mode: the editor keeps its history and selection. */}
        <EditorContent editor={editor} hidden={source !== null} />
      </div>
      <p id={`${id}-help`} className="mt-2 text-sm text-muted-foreground">
        Alt+F10 : barre d'outils · Ctrl+S : enregistrer
        {full ? ' · Dans un tableau, Tab passe à la cellule suivante.' : '.'}
      </p>
    </div>
  )
})

export default RichEditor
