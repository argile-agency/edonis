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
import { ShowcaseSection } from './section-header'

export function CardsSection() {
  return (
    <ShowcaseSection
      id="cartes"
      title="Cartes"
      intro="Les cartes regroupent ce qui va ensemble : un cours, un devoir, un réglage."
      components="Card, Progress"
    >
      <Card className="max-w-sm">
        <CardHeader>
          <CardTitle>Introduction à JavaScript</CardTitle>
          <CardDescription>12 leçons · 3 devoirs</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Progress value={45} aria-label="Progression : 45 %" />
          <p className="text-sm text-muted-foreground">45 % terminé</p>
        </CardContent>
        <CardFooter>
          <Button type="button" variant="outline" className="font-normal">
            Continuer le cours
          </Button>
        </CardFooter>
      </Card>
    </ShowcaseSection>
  )
}
