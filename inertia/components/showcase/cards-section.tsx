import type { ComponentProps } from 'react'
import { Button } from '~/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '~/components/ui/card'
import { Progress } from '~/components/ui/progress'
import { ShowcaseSection, Specimen, SpecimenRow } from './section-header'

type CardVariant = ComponentProps<typeof Card>['variant']

function VariantCard({
  variant,
  title,
  text,
}: {
  variant: CardVariant
  title: string
  text: string
}) {
  return (
    <div className="space-y-1">
      <Card variant={variant} padding="sm">
        <CardHeader>
          <CardTitle className="text-base font-bold">{title}</CardTitle>
          <CardDescription>{text}</CardDescription>
        </CardHeader>
      </Card>
      <p className="text-sm font-mono text-muted-foreground">{variant}</p>
    </div>
  )
}

// Every kept Card variant and padding, and every Progress variant and size (D-14).
export function CardsSection() {
  return (
    <ShowcaseSection
      id="cartes"
      title="Cartes"
      intro="Les cartes regroupent ce qui va ensemble : un cours, un devoir, un réglage. Une barre montre où en est l'apprenant."
      components="Card, Progress"
    >
      <div className="space-y-8">
        <Card className="max-w-sm">
          <CardHeader>
            <CardTitle>Introduction à JavaScript</CardTitle>
            <CardDescription>12 leçons · 3 devoirs</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Progress value={45} aria-label="Progression : 45 %" />
            <p className="text-sm text-muted-foreground">45 % terminé</p>
          </CardContent>
          <CardFooter>
            <Button type="button" variant="outline" className="font-normal">
              Continuer le cours
            </Button>
          </CardFooter>
        </Card>

        <div>
          <h3 className="text-base font-bold mb-4">Variantes</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <VariantCard variant="default" title="Cours" text="Introduction à JavaScript" />
            <VariantCard variant="elevated" title="Cours à la une" text="Mis en avant ce mois-ci" />
            <VariantCard variant="outline" title="Réglage" text="Inscriptions sur demande" />
            <VariantCard variant="ghost" title="Note" text="Aucun cadre, sur le fond de page" />
            <VariantCard
              variant="interactive"
              title="Ouvrir le cours"
              text="Toute la carte réagit au survol"
            />
            <VariantCard variant="success" title="Cours publié" text="Visible par les apprenants" />
            <VariantCard variant="warning" title="Devoir bientôt dû" text="À rendre dans 2 jours" />
            <VariantCard
              variant="destructive"
              title="Devoir en retard"
              text="Date limite dépassée hier"
            />
            <VariantCard variant="info" title="Nouvelle ressource" text="Une vidéo a été ajoutée" />
            <VariantCard variant="accent" title="Atelier en direct" text="Jeudi à 18 h" />
          </div>
        </div>

        <div>
          <h3 className="text-base font-bold mb-4">Marges intérieures</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(['none', 'sm', 'default', 'lg'] as const).map((padding) => (
              <div key={padding} className="space-y-1">
                <Card padding={padding}>
                  <p className="text-sm">Contenu de la carte</p>
                </Card>
                <p className="text-sm font-mono text-muted-foreground">padding="{padding}"</p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-base font-bold mb-4">Barres de progression</h3>
          <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
            <Specimen name="default">
              <Progress value={45} className="w-64" aria-label="Progression du cours : 45 %" />
            </Specimen>
            <Specimen name="success">
              <Progress
                variant="success"
                value={100}
                className="w-64"
                aria-label="Cours terminé : 100 %"
              />
            </Specimen>
            <Specimen name="warning">
              <Progress
                variant="warning"
                value={60}
                className="w-64"
                aria-label="Temps écoulé : 60 %"
              />
            </Specimen>
            <Specimen name="destructive">
              <Progress
                variant="destructive"
                value={90}
                className="w-64"
                aria-label="Quota de stockage : 90 %"
              />
            </Specimen>
            <Specimen name="info">
              <Progress
                variant="info"
                value={30}
                className="w-64"
                aria-label="Vidéo regardée : 30 %"
              />
            </Specimen>
            <Specimen name="accent">
              <Progress
                variant="accent"
                value={75}
                className="w-64"
                aria-label="Objectif hebdomadaire : 75 %"
              />
            </Specimen>
          </div>
        </div>

        <SpecimenRow title="Tailles de barre">
          <Specimen name='size="sm"'>
            <Progress size="sm" value={45} className="w-48" aria-label="Petite barre : 45 %" />
          </Specimen>
          <Specimen name='size="default"'>
            <Progress value={45} className="w-48" aria-label="Barre normale : 45 %" />
          </Specimen>
          <Specimen name='size="lg"'>
            <Progress size="lg" value={45} className="w-48" aria-label="Grande barre : 45 %" />
          </Specimen>
        </SpecimenRow>
      </div>
    </ShowcaseSection>
  )
}
