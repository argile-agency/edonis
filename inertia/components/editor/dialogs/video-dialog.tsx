import { useState, type FormEvent } from 'react'
import type { Editor } from '@tiptap/react'
import { CheckCircle2, Info } from 'lucide-react'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { isSafeLink, videoEmbed } from '~/lib/safe_url'

const PROVIDER = { youtube: 'Vidéo YouTube', vimeo: 'Vidéo Vimeo' } as const
const RECOGNISED = {
  youtube: 'Vidéo YouTube reconnue',
  vimeo: 'Vidéo Vimeo reconnue',
} as const

export default function VideoDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const value = url.trim()
  // Exact hosts only (T-06-29); anything else becomes a plain link.
  const embed = videoEmbed(value)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (embed) {
      editor.commands.insertEdVideo({ src: embed.src, title: title.trim() || null })
    } else if (isSafeLink(value)) {
      editor
        .chain()
        .insertContent({
          type: 'text',
          text: value,
          marks: [{ type: 'link', attrs: { href: value } }],
        })
        // The link mark is inclusive (autolink): text typed next must not extend it.
        .unsetMark('link')
        .run()
    } else {
      setError('Adresse non valide. Saisissez une adresse qui commence par https://.')
      document.getElementById('video-url')?.focus()
      return
    }
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form noValidate onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Insérer une vidéo</DialogTitle>
          </DialogHeader>
          <div>
            <Label htmlFor="video-url">Adresse de la vidéo (obligatoire)</Label>
            <Input
              id="video-url"
              type="url"
              placeholder="https://www.youtube.com/watch?v=…"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value)
                setError(null)
              }}
              aria-invalid={!!error}
              aria-describedby={`video-url-help${error ? ' video-url-error' : ''}`}
            />
            <p id="video-url-help" className="mt-1 text-sm text-muted-foreground">
              YouTube ou Vimeo. Toute autre adresse est insérée comme simple lien.
            </p>
            {error && (
              <p id="video-url-error" className="mt-1 text-sm text-destructive">
                {error}
              </p>
            )}
            <p role="status" className="mt-1 flex items-center gap-2 text-sm">
              {embed ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                  {RECOGNISED[embed.provider]}
                </>
              ) : value ? (
                <>
                  <Info className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  Adresse non reconnue : elle sera insérée comme lien.
                </>
              ) : null}
            </p>
          </div>
          <div>
            <Label htmlFor="video-title">Titre de la vidéo</Label>
            <Input
              id="video-title"
              value={title}
              placeholder={embed ? PROVIDER[embed.provider] : undefined}
              onChange={(e) => setTitle(e.target.value)}
              aria-describedby="video-title-help"
            />
            <p id="video-title-help" className="mt-1 text-sm text-muted-foreground">
              Lu par les lecteurs d'écran. Par défaut : « Vidéo YouTube » ou « Vidéo Vimeo ».
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="font-normal" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" className="font-bold">
              {embed || !value ? 'Insérer la vidéo' : 'Insérer le lien'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
