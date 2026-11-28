import { useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { ShowcaseSection, Specimen } from './section-header'

// Every Alert variant (D-14); info, warning and destructive came back in 3.2 once their text reached AA.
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
            <AlertDescription>Votre enseignant a bien reçu votre travail.</AlertDescription>
          </Alert>
        </Specimen>
        <Specimen name="info">
          <Alert variant="info">
            <AlertTitle>Nouvelle version du cours</AlertTitle>
            <AlertDescription>Les modules 3 et 4 ont été mis à jour.</AlertDescription>
          </Alert>
        </Specimen>
        <Specimen name="warning">
          <Alert variant="warning">
            <AlertTitle>Échéance proche</AlertTitle>
            <AlertDescription>Le devoir est à rendre demain à 18 h.</AlertDescription>
          </Alert>
        </Specimen>
        <Specimen name="destructive">
          <Alert variant="destructive">
            <AlertTitle>Envoi impossible</AlertTitle>
            <AlertDescription>
              Le fichier dépasse 20 Mo. Choisissez un fichier plus léger.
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
