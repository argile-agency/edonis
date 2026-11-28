import { useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { ShowcaseSection, Specimen } from './section-header'

// Every kept Alert variant that passes AA in both themes (D-14); failing ones are logged for the « Refonte visuelle ».
export function AlertsSection() {
  const [dismissed, setDismissed] = useState(false)

  return (
    <ShowcaseSection
      id="alertes"
      title="Alertes"
      intro="Les messages importants restent à l'écran jusqu'à ce que vous les lisiez."
      components="Alert, AlertTitle, AlertDescription"
    >
      <div className="max-w-3xl space-y-4">
        <Specimen name="default">
          <Alert>
            <AlertTitle>Nouveau devoir</AlertTitle>
            <AlertDescription>
              Le devoir « Exercices sur les boucles » est à rendre dans 2 jours.
            </AlertDescription>
          </Alert>
        </Specimen>
        <Specimen name="success">
          <Alert variant="success">
            <AlertTitle>Copie envoyée</AlertTitle>
            {/* Full opacity: the default opacity-90 drops the success text below 4.5:1 in light */}
            <AlertDescription className="opacity-100">
              Votre enseignant a bien reçu votre travail.
            </AlertDescription>
          </Alert>
        </Specimen>
        {!dismissed && (
          <Specimen name="dismissible">
            <Alert dismissible onDismiss={() => setDismissed(true)}>
              <AlertTitle>Bienvenue dans votre espace</AlertTitle>
              <AlertDescription>Fermez ce message avec la croix une fois lu.</AlertDescription>
            </Alert>
          </Specimen>
        )}
      </div>
    </ShowcaseSection>
  )
}
