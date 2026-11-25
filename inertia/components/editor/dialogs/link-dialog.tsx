import { useState, type FormEvent } from 'react'
import type { Editor } from '@tiptap/react'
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
import { isSafeLink } from '~/lib/safe_url'

// http(s), platform paths starting with a single / (isSafeLink) and mailto: (T-06-27; the server re-checks).
export const isAllowedHref = (href: string) => isSafeLink(href) || /^mailto:[^\s]+$/i.test(href)

const TITLE = {
  edit: 'Modifier le lien',
  insert: 'Insérer un lien',
}

const INVALID =
  'Adresse non valide. Utilisez une adresse qui commence par https://, http:// ou mailto:, ou une adresse de la plateforme qui commence par /.'

export default function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  // Read once on open: the dialog does not change the editor selection.
  const [initial] = useState(() => {
    const { from, to, empty } = editor.state.selection
    return {
      editing: editor.isActive('link'),
      href: (editor.getAttributes('link').href as string | undefined) ?? '',
      text: editor.state.doc.textBetween(from, to, ' '),
      empty,
    }
  })
  const [href, setHref] = useState(initial.href)
  const [text, setText] = useState(initial.text)
  const [error, setError] = useState<string | null>(null)

  const apply = (event: FormEvent) => {
    event.preventDefault()
    const value = href.trim()
    if (!isAllowedHref(value)) {
      setError(INVALID)
      document.getElementById('link-href')?.focus()
      return
    }
    const chain = editor.chain()
    if (initial.editing) {
      chain.extendMarkRange('link').setLink({ href: value }).run()
    } else if (initial.empty) {
      chain
        .insertContent({
          type: 'text',
          text: text.trim() || value,
          marks: [{ type: 'link', attrs: { href: value } }],
        })
        // The link mark is inclusive (autolink): text typed next must not extend it.
        .unsetMark('link')
        .run()
    } else {
      chain.setLink({ href: value }).run()
    }
    onClose()
  }

  const remove = () => {
    editor.chain().extendMarkRange('link').unsetLink().run()
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {/* noValidate: type=url would reject platform paths before our check. */}
        <form noValidate onSubmit={apply} className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {initial.editing ? TITLE.edit : TITLE.insert}
            </DialogTitle>
          </DialogHeader>
          <div>
            <Label htmlFor="link-href">Adresse (obligatoire)</Label>
            <Input
              id="link-href"
              type="url"
              placeholder="https://…"
              value={href}
              onChange={(e) => {
                setHref(e.target.value)
                setError(null)
              }}
              aria-invalid={!!error}
              aria-describedby={error ? 'link-href-error' : undefined}
            />
            {error && (
              <p id="link-href-error" className="mt-1 text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          {!initial.editing && (
            <div>
              <Label htmlFor="link-text">Texte affiché</Label>
              <Input
                id="link-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                readOnly={!initial.empty}
              />
            </div>
          )}
          <DialogFooter>
            {initial.editing && (
              <Button type="button" variant="outline" className="font-normal" onClick={remove}>
                Retirer le lien
              </Button>
            )}
            <Button type="button" variant="outline" className="font-normal" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" className="font-bold">
              Appliquer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
