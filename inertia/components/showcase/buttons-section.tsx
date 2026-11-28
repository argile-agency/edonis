import { Plus } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { ShowcaseSection } from './section-header'

// Demo buttons are inert: type="button" and no handler.
export function ButtonsSection() {
  return (
    <ShowcaseSection
      id="boutons"
      title="Boutons"
      intro="Un seul bouton plein par écran : c'est l'action que l'on attend de vous."
      components="Button"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" className="font-bold">
            Enregistrer le cours
          </Button>
          <Button type="button" variant="secondary" className="font-bold">
            Secondaire
          </Button>
          <Button type="button" variant="outline" className="font-normal">
            Annuler la modification
          </Button>
          <Button type="button" variant="ghost" className="font-normal">
            Fermer le panneau
          </Button>
          <Button type="button" variant="link" className="font-normal">
            En savoir plus
          </Button>
          <Button type="button" variant="destructive" className="font-bold">
            Supprimer le devoir
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" className="font-normal">
            Petit
          </Button>
          <Button type="button" variant="outline" className="font-normal">
            Normal
          </Button>
          <Button type="button" variant="outline" size="lg" className="font-normal">
            Grand
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="font-normal"
            aria-label="Ajouter"
          >
            <Plus aria-hidden="true" />
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" className="font-normal" disabled>
            Indisponible
          </Button>
          <Button type="button" variant="outline" className="font-normal">
            <Plus aria-hidden="true" />
            Ajouter une section
          </Button>
        </div>
      </div>
    </ShowcaseSection>
  )
}
