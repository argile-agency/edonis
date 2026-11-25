import { Info } from 'lucide-react'
import { cn } from '~/lib/utils'

// Client-only helpers (called from event handlers, never during SSR).
const parse = (html: string) => {
  const t = document.createElement('template')
  t.innerHTML = html
  return t
}

/** One top-level block per line (UI-SPEC S6). */
export const prettyHtml = (html: string) => {
  const t = parse(html)
  for (const el of [...t.content.children].slice(1)) el.before('\n')
  return t.innerHTML
}

/** Inverse of prettyHtml for the dirty check: drops whitespace-only top-level text. */
export const compactHtml = (html: string) => {
  const t = parse(html)
  for (const n of [...t.content.childNodes]) {
    if (n.nodeType === Node.TEXT_NODE && !n.textContent?.trim()) n.remove()
  }
  return t.innerHTML
}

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
