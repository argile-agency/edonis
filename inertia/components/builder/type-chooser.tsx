import { useRef, useState } from 'react'
import {
  CheckCircle2,
  ClipboardList,
  FileText,
  FileUp,
  Film,
  HelpCircle,
  Link as LinkIcon,
} from 'lucide-react'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import type { ContentType } from '~/lib/builder_tree'

type Choice = { type: ContentType; icon: typeof FileText; name: string; description: string }

const RESOURCES: Choice[] = [
  {
    type: 'page',
    icon: FileText,
    name: 'Page',
    description: 'Texte mis en forme avec images, vidéos, tableaux et encadrés.',
  },
  {
    type: 'file',
    icon: FileUp,
    name: 'Fichier',
    description: 'Un document à télécharger : PDF, présentation, tableur…',
  },
  {
    type: 'link',
    icon: LinkIcon,
    name: 'Lien',
    description: 'Une adresse vers un site ou une ressource en ligne.',
  },
  {
    type: 'video',
    icon: Film,
    name: 'Vidéo',
    description: 'Une vidéo YouTube ou Vimeo à regarder dans le cours.',
  },
]

const ACTIVITIES: Choice[] = [
  {
    type: 'assignment',
    icon: ClipboardList,
    name: 'Devoir',
    description: "Un travail à rendre, corrigé par l'enseignant.",
  },
  {
    type: 'quiz',
    icon: HelpCircle,
    name: 'Quiz',
    description: 'Une série de questions avec correction.',
  },
]

/** Display name of each content type, as shown on the chooser cards. */
export const CONTENT_TYPE_NAMES = Object.fromEntries(
  [...RESOURCES, ...ACTIVITIES].map((c) => [c.type, c.name])
) as Record<ContentType, string>

export interface TypeChooserProps {
  open: boolean
  sectionTitle: string
  onOpenChange(open: boolean): void
  onChoose(type: ContentType): void
}

/** S1 (D-01): Moodle-style « Ajouter une activité ou ressource » dialog. */
export function TypeChooser({ open, sectionTitle, onOpenChange, onChoose }: TypeChooserProps) {
  const [choice, setChoice] = useState<ContentType | null>(null)
  const pageRadio = useRef<HTMLInputElement>(null)

  const change = (next: boolean) => {
    if (!next) setChoice(null)
    onOpenChange(next)
  }
  const confirm = (type: ContentType) => {
    setChoice(null)
    onChoose(type)
  }

  const card = (c: Choice) => {
    const Icon = c.icon
    const selected = choice === c.type
    const descId = `type-chooser-${c.type}-description`
    return (
      <label
        key={c.type}
        onDoubleClick={() => confirm(c.type)}
        className={`relative flex cursor-pointer flex-col gap-2 rounded-lg border p-4 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring ${
          selected ? 'border-[hsl(var(--primary))] bg-primary/10' : 'bg-card hover:bg-muted/30'
        }`}
      >
        <input
          ref={c.type === 'page' ? pageRadio : undefined}
          type="radio"
          name="contentType"
          value={c.type}
          checked={selected}
          onChange={() => setChoice(c.type)}
          aria-describedby={descId}
          className="sr-only"
        />
        {selected && (
          <CheckCircle2
            className="absolute right-2 top-2 h-4 w-4 text-[hsl(var(--primary))]"
            aria-hidden="true"
          />
        )}
        <Icon className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <span className="text-base font-bold">{c.name}</span>
        <span id={descId} className="text-sm text-muted-foreground">
          {c.description}
        </span>
      </label>
    )
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent
        className="max-h-[calc(100vh-2rem)] max-w-3xl overflow-y-auto"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          pageRadio.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">Ajouter une activité ou ressource</DialogTitle>
          <DialogDescription>Dans la section « {sectionTitle} »</DialogDescription>
        </DialogHeader>
        <form
          id="type-chooser"
          onSubmit={(e) => {
            e.preventDefault()
            if (choice) confirm(choice)
          }}
        >
          <fieldset className="mb-6">
            <legend className="mb-2 text-sm font-bold text-muted-foreground">Ressources</legend>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{RESOURCES.map(card)}</div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-muted-foreground">Activités</legend>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{ACTIVITIES.map(card)}</div>
          </fieldset>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              className="font-normal"
              onClick={() => change(false)}
            >
              Annuler
            </Button>
            <Button type="submit" className="font-bold" disabled={!choice}>
              Ajouter
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
