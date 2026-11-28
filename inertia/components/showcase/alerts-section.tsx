import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { ShowcaseSection } from './section-header'

export function AlertsSection() {
  return (
    <ShowcaseSection
      id="alertes"
      title="Alertes"
      intro="Les messages importants restent à l'écran jusqu'à ce que vous les lisiez."
      components="Alert, AlertTitle, AlertDescription"
    >
      <div className="max-w-3xl space-y-4">
        <Alert>
          <AlertTitle>Nouveau devoir</AlertTitle>
          <AlertDescription>
            Le devoir « Exercices sur les boucles » est à rendre dans 2 jours.
          </AlertDescription>
        </Alert>
        <Alert variant="success">
          <AlertTitle>Copie envoyée</AlertTitle>
          <AlertDescription>Votre enseignant a bien reçu votre travail.</AlertDescription>
        </Alert>
      </div>
    </ShowcaseSection>
  )
}
