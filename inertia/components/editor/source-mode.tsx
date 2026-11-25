import { Info } from 'lucide-react'
import { cn } from '~/lib/utils'

const BLOCK_END = /(<\/(?:p|h[2-4]|ul|ol|blockquote|pre|table|div)>|<hr>)/g

/** One block per line (UI-SPEC S6). Serialized text never holds a raw `<`, so this only splits tags. */
export const prettyHtml = (html: string) => html.replace(BLOCK_END, '$1\n').trimEnd()

/** Inverse of prettyHtml, used for the dirty check while the textarea is shown. */
export const compactHtml = (html: string) =>
  html.replace(new RegExp(`${BLOCK_END.source}\n`, 'g'), '$1')

interface SourceModeProps {
  id: string
  value: string
  onChange: (value: string) => void
  minHeightClass: string
}

export default function SourceMode({ id, value, onChange, minHeightClass }: SourceModeProps) {
  return (
    <div>
      <p className="flex gap-2 border-b p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Mode source. Le code est nettoyé à l'enregistrement : les balises et attributs non autorisés
        sont retirés. Au retour à l'éditeur visuel, ce qu'il ne sait pas afficher est aussi retiré.
      </p>
      <label htmlFor={`${id}-source`} className="sr-only">
        Code source HTML
      </label>
      <textarea
        id={`${id}-source`}
        className={cn(
          'block w-full resize-y rounded-b-lg bg-card p-4 font-mono text-sm',
          minHeightClass
        )}
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}
