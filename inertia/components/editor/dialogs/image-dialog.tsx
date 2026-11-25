import { useEffect, useRef, useState, type DragEvent } from 'react'
import type { Editor } from '@tiptap/react'
import { Globe, ImagePlus, Upload as UploadIcon } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Progress } from '~/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { Textarea } from '~/components/ui/textarea'
import {
  formatCap,
  formatMo,
  importImage,
  uploadImage,
  type UploadResult,
} from '~/lib/upload_image'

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
  | { status: 'importing' }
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
    case 'invalid':
      return 'Adresse non valide. Saisissez une adresse qui commence par https:// ou http://.'
    case 'ssrf':
      return "Cette adresse n'est pas autorisée : elle pointe vers un réseau interne. Utilisez une adresse publique."
    case 'timeout':
      return "Le site n'a pas répondu à temps. Réessayez, ou téléchargez l'image puis téléversez-la."
    case 'not_image':
      return 'Cette adresse ne renvoie pas une image JPG, PNG, WebP ou GIF.'
    case 'http':
      return failure.status
        ? `Impossible de récupérer l'image (erreur ${failure.status}). Vérifiez l'adresse.`
        : "Impossible de récupérer l'image. Vérifiez l'adresse."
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
  const [tab, setTab] = useState('upload')
  const [address, setAddress] = useState('')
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

  const startImport = async () => {
    controller.current?.abort()
    lastFile.current = null
    const url = address.trim()
    if (!/^https?:\/\/\S+$/i.test(url)) {
      return setUpload({ status: 'error', failure: { ok: false, code: 'invalid' }, ext: '' })
    }
    const current = new AbortController()
    controller.current = current
    setUpload({ status: 'importing' })
    const result = await importImage(courseId, url)
    if (current.signal.aborted) return
    const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || '') || url
    setUpload(
      result.ok
        ? {
            status: 'ready',
            url: result.url,
            width: result.width,
            height: result.height,
            name,
            size: result.size,
          }
        : { status: 'error', failure: result, ext: '' }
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
      : upload.status === 'importing'
        ? 'Import en cours…'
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
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList aria-label="Source de l'image">
              <TabsTrigger value="upload" className="gap-2">
                <UploadIcon className="h-4 w-4" aria-hidden="true" />
                Téléverser
              </TabsTrigger>
              <TabsTrigger value="url" className="gap-2">
                <Globe className="h-4 w-4" aria-hidden="true" />
                Depuis une adresse
              </TabsTrigger>
            </TabsList>
            <TabsContent value="upload">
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
                  {imageMaxMb !== undefined && `, ${formatCap(imageMaxMb)} maximum`}. Vous pouvez
                  aussi déposer l'image ici.
                </p>
              </div>
            </TabsContent>
            <TabsContent value="url">
              <form
                className="grid gap-2"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault()
                  // React events cross the portal: never submit an enclosing page form
                  event.stopPropagation()
                  void startImport()
                }}
              >
                <Label htmlFor="image-url">Adresse de l'image (obligatoire)</Label>
                <div className="flex gap-2">
                  <Input
                    id="image-url"
                    type="url"
                    placeholder="https://…"
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    aria-describedby="image-url-help"
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    className="font-normal"
                    disabled={upload.status === 'importing'}
                  >
                    Importer
                  </Button>
                </div>
                <p id="image-url-help" className="text-sm text-muted-foreground">
                  L'image est copiée sur la plateforme : elle reste affichée même si le site
                  d'origine la retire.
                </p>
              </form>
            </TabsContent>
          </Tabs>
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
