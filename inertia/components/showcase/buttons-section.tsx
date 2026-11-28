import { Plus, Trash2 } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { ShowcaseSection, Specimen, SpecimenRow } from './section-header'

// Demo buttons are inert: type="button" and no handler. Every kept variant and size (D-14); info is back since 3.2 (D-02).
export function ButtonsSection() {
  return (
    <ShowcaseSection
      id="boutons"
      title="Boutons"
      intro="Un seul bouton plein par écran : c'est l'action que l'on attend de vous."
      components="Button"
    >
      <div className="space-y-6">
        <SpecimenRow title="Variantes">
          <Specimen name="default">
            <Button type="button" className="font-bold">
              Enregistrer le cours
            </Button>
          </Specimen>
          <Specimen name="secondary">
            <Button type="button" variant="secondary" className="font-bold">
              Secondaire
            </Button>
          </Specimen>
          <Specimen name="outline">
            <Button type="button" variant="outline" className="font-normal">
              Annuler la modification
            </Button>
          </Specimen>
          <Specimen name="ghost">
            <Button type="button" variant="ghost" className="font-normal">
              Fermer le panneau
            </Button>
          </Specimen>
          <Specimen name="link">
            <Button type="button" variant="link" className="font-normal">
              En savoir plus
            </Button>
          </Specimen>
          <Specimen name="destructive">
            <Button type="button" variant="destructive" className="font-bold">
              Supprimer le devoir
            </Button>
          </Specimen>
        </SpecimenRow>
        <SpecimenRow title="Couleurs d'état">
          <Specimen name="success">
            <Button type="button" variant="success" className="font-bold">
              Valider la copie
            </Button>
          </Specimen>
          <Specimen name="warning">
            <Button type="button" variant="warning" className="font-bold">
              Relancer l'apprenant
            </Button>
          </Specimen>
          <Specimen name="info">
            <Button type="button" variant="info" className="font-bold">
              Voir les détails
            </Button>
          </Specimen>
          <Specimen name="accent">
            <Button type="button" variant="accent" className="font-bold">
              Découvrir le cours
            </Button>
          </Specimen>
        </SpecimenRow>
        <SpecimenRow title="Teintes douces">
          <Specimen name="soft-primary">
            <Button type="button" variant="soft-primary" className="font-bold">
              S'inscrire
            </Button>
          </Specimen>
          <Specimen name="soft-success">
            <Button type="button" variant="soft-success" className="font-bold">
              Marquer comme terminé
            </Button>
          </Specimen>
          <Specimen name="soft-warning">
            <Button type="button" variant="soft-warning" className="font-bold">
              Prolonger le délai
            </Button>
          </Specimen>
          <Specimen name="soft-destructive">
            <Button type="button" variant="soft-destructive" className="font-bold">
              Retirer du groupe
            </Button>
          </Specimen>
          <Specimen name="soft-info">
            <Button type="button" variant="soft-info" className="font-bold">
              Afficher l'aide
            </Button>
          </Specimen>
        </SpecimenRow>
        <SpecimenRow title="Tailles">
          <Specimen name="sm">
            <Button type="button" variant="outline" size="sm" className="font-normal">
              Petit
            </Button>
          </Specimen>
          <Specimen name="default">
            <Button type="button" variant="outline" className="font-normal">
              Normal
            </Button>
          </Specimen>
          <Specimen name="lg">
            <Button type="button" variant="outline" size="lg" className="font-normal">
              Grand
            </Button>
          </Specimen>
          <Specimen name="xl">
            <Button type="button" size="xl" className="font-bold">
              Commencer le cours
            </Button>
          </Specimen>
          <Specimen name="icon-sm">
            <Button type="button" variant="outline" size="icon-sm" aria-label="Ajouter">
              <Plus aria-hidden="true" />
            </Button>
          </Specimen>
          <Specimen name="icon">
            <Button type="button" variant="outline" size="icon" aria-label="Ajouter">
              <Plus aria-hidden="true" />
            </Button>
          </Specimen>
          <Specimen name="icon-lg">
            <Button type="button" variant="outline" size="icon-lg" aria-label="Supprimer">
              <Trash2 aria-hidden="true" />
            </Button>
          </Specimen>
        </SpecimenRow>
        <SpecimenRow title="États">
          <Specimen name="disabled">
            <Button type="button" variant="outline" className="font-normal" disabled>
              Indisponible
            </Button>
          </Specimen>
          <Specimen name="avec icône">
            <Button type="button" variant="outline" className="font-normal">
              <Plus aria-hidden="true" />
              Ajouter une section
            </Button>
          </Specimen>
        </SpecimenRow>
      </div>
    </ShowcaseSection>
  )
}
