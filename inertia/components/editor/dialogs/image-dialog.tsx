import { useEffect, useRef, useState, type DragEvent } from 'react'
import type { Editor } from '@tiptap/react'
import { ImagePlus } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Label } from '~/components/ui/label'
import { Progress } from '~/components/ui/progress'
import { Textarea } from '~/components/ui/textarea'
import { formatCap, formatMo, uploadImage, type UploadResult } from '~/lib/upload_image'

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif']

type Failure = Extract<UploadResult, { ok: false }>
type Ready = {
  url: string
  width: number | null
  height: number | null
  name: string
  size?: number
}
type Upload =
  | { status: 'idle' }
  | { status: 'uploading'; percent: number }
  | { status: 'error'; failure: Failure; ext: string }
  | ({ status: 'ready' } & Ready)

// UI-SPEC S7 error table. `session` (CSRF redirect) shows the failed copy.
function errorText({ failure, ext }: { failure: Failure; ext: string }, capMb?: number): string {
  switch (failure.code) {
    case 'svg':
      return 'Les images SVG ne sont pas acceptées. Exportez-la en PNG ou en WebP, puis réessayez.'
    case 'type':
      return `Format non accepté (${ext}). Choisissez une image JPG, PNG, WebP ou GIF.`
    case 'too_large': {
      const size = failure.size === undefined ? '' : `${formatMo(failure.size)} pour `
      const cap = failure.cap ?? capMb
      const max = cap === undefined ? 'la taille maximale' : `${formatCap(cap)} maximum`
      return `Image trop lourde : ${size}${max}. Réduisez-la ou compressez-la, puis réessayez.`
    }
    case 'unreadable':
      // The server's pixel limit counts every frame, so a long animated GIF lands here too.
      return "Ce fichier n'est pas une image lisible, ou c'est une animation trop longue. Essayez une autre image."
    default:
      return "L'envoi a échoué. Vérifiez votre connexion, puis réessayez."
  }
}

const extOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''

/** Browser-side check before sending (UX only, the server checks again). */
function checkFile(file: File, capMb?: number): Failure | null {
  const ext = extOf(file.name)
  if (file.type === 'image/svg+xml' || ext === 'svg') return { ok: false, code: 'svg' }
  if (!ACCEPT.includes(file.type) && !EXTENSIONS.includes(ext)) return { ok: false, code: 'type' }
  // Same 1024-based Mo as the server's `${cap}mb`.
  if (capMb !== undefined && file.size > capMb * 1024 * 1024) {
    return { ok: false, code: 'too_large', size: file.size, cap: capMb }
  }
  return null
}

export default function ImageDialog({
  editor,
  courseId,
  imageMaxMb,
  initialFile,
  onClose,
}: {
  editor: Editor
  courseId: number
  imageMaxMb?: number
  initialFile: File | null
  onClose: () => void
}) {
  // Edit mode: an image node is selected and no file was pasted or dropped.
  const [existing] = useState<Ready | null>(() => {
    if (initialFile || !editor.isActive('image')) return null
    const { src, width, height } = editor.getAttributes('image')
    return { url: src, width, height, name: '' }
  })
  const [upload, setUpload] = useState<Upload>(() =>
    existing ? { status: 'ready', ...existing } : { status: 'idle' }
  )
  const [alt, setAlt] = useState<string>(
    () => (existing && editor.getAttributes('image').alt) || ''
  )
  const [decorative, setDecorative] = useState(
    () => !!existing && editor.getAttributes('image').alt === ''
  )
  const [altError, setAltError] = useState(false)
  const [dragging, setDragging] = useState(false)
  const lastFile = useRef<File | null>(null)
  const controller = useRef<AbortController | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const start = async (file: File) => {
    controller.current?.abort()
    lastFile.current = file
    const ext = extOf(file.name)
    const refused = checkFile(file, imageMaxMb)
    if (refused) return setUpload({ status: 'error', failure: refused, ext })

    const current = new AbortController()
    controller.current = current
    setUpload({ status: 'uploading', percent: 0 })
    const result = await uploadImage(
      courseId,
      file,
      (percent) => !current.signal.aborted && setUpload({ status: 'uploading', percent }),
      current.signal
    )
    if (current.signal.aborted) return
    setUpload(
      result.ok
        ? {
            status: 'ready',
            url: result.url,
            width: result.width,
            height: result.height,
            name: file.name,
            size: result.size,
          }
        : { status: 'error', failure: result, ext }
    )
  }

  // A pasted or dropped file starts uploading at once (UI-SPEC S5 « Paste »).
  useEffect(() => {
    if (initialFile) void start(initialFile)
    return () => controller.current?.abort()
  }, [])

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) void start(file)
  }

  const submit = () => {
    if (upload.status !== 'ready') return
    if (!decorative && !alt.trim()) {
      setAltError(true)
      document.getElementById('image-alt')?.focus()
      return
    }
    // Decorative images store alt="" (D-13).
    const text = decorative ? '' : alt.trim()
    if (existing && upload.url === existing.url) {
      editor.commands.updateAttributes('image', { alt: text })
    } else {
      editor.commands.setImage({
        src: upload.url,
        alt: text,
        width: upload.width ?? undefined,
        height: upload.height ?? undefined,
      })
    }
    onClose()
  }

  const status =
    upload.status === 'uploading'
      ? upload.percent < 100
        ? `Envoi en cours… ${upload.percent} %`
        : "Optimisation de l'image…"
      : upload.status === 'error'
        ? errorText(upload, imageMaxMb)
        : ''

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            {existing ? "Modifier l'image" : 'Insérer une image'}
          </DialogTitle>
        </DialogHeader>

        {upload.status === 'ready' ? (
          <div className="flex items-start gap-3">
            <img
              src={upload.url}
              alt=""
              className="max-h-40 max-w-[60%] rounded-md border object-contain"
            />
            <div className="grid gap-2 text-sm">
              {upload.name && (
                <span>
                  {upload.name}
                  {upload.size !== undefined && ` · ${formatMo(upload.size)}`}
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="justify-start"
                onClick={() => setUpload({ status: 'idle' })}
              >
                Changer d'image
              </Button>
            </div>
          </div>
        ) : (
          <div
            className={
              'rounded-lg border-2 border-dashed p-6 text-center' +
              (dragging ? ' border-primary bg-muted' : '')
            }
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <ImagePlus className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <Button
              type="button"
              variant="outline"
              className="mt-2 font-normal"
              disabled={upload.status === 'uploading'}
              onClick={() => fileInput.current?.click()}
              aria-describedby="image-file-help"
            >
              Choisir une image
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void start(file)
              }}
            />
            <p id="image-file-help" className="mt-2 text-sm text-muted-foreground">
              JPG, PNG, WebP ou GIF
              {imageMaxMb !== undefined && `, ${formatCap(imageMaxMb)} maximum`}. Vous pouvez aussi
              déposer l'image ici.
            </p>
          </div>
        )}

        {upload.status === 'uploading' && (
          <Progress value={upload.percent} ariaLabel="Envoi de l'image" />
        )}
        <p
          role="status"
          className={upload.status === 'error' ? 'text-sm text-destructive' : 'text-sm'}
        >
          {status}
        </p>
        {upload.status === 'error' &&
          ['failed', 'session'].includes(upload.failure.code) &&
          lastFile.current && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start font-normal"
              onClick={() => lastFile.current && start(lastFile.current)}
            >
              Réessayer
            </Button>
          )}

        <div>
          <Label htmlFor="image-alt">Texte alternatif (obligatoire)</Label>
          <Textarea
            id="image-alt"
            rows={2}
            value={alt}
            disabled={decorative}
            onChange={(event) => {
              setAlt(event.target.value)
              setAltError(false)
            }}
            aria-invalid={altError}
            aria-describedby={`image-alt-help${altError ? ' image-alt-error' : ''}`}
          />
          <p id="image-alt-help" className="mt-1 text-sm text-muted-foreground">
            Décrivez ce que l'image apporte au contenu, en une ou deux phrases.
          </p>
          {altError && (
            <p id="image-alt-error" className="mt-1 text-sm text-destructive">
              Saisissez un texte alternatif ou cochez « Image décorative ».
            </p>
          )}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="image-decorative"
              checked={decorative}
              onCheckedChange={(checked) => {
                setDecorative(checked === true)
                if (checked === true) {
                  setAlt('')
                  setAltError(false)
                }
              }}
              aria-describedby="image-decorative-help"
            />
            <Label htmlFor="image-decorative" className="font-normal">
              Image décorative (aucun texte alternatif)
            </Label>
          </div>
          <p id="image-decorative-help" className="mt-1 text-sm text-muted-foreground">
            À cocher seulement si l'image n'apporte aucune information.
          </p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" className="font-normal" onClick={onClose}>
            Annuler
          </Button>
          <Button
            type="button"
            className="font-bold"
            disabled={upload.status !== 'ready'}
            onClick={submit}
          >
            {existing ? 'Enregistrer' : "Insérer l'image"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
