import { CheckCircle2, Clock } from 'lucide-react'
import { Badge } from '~/components/ui/badge'
import { StatusBadge } from '~/components/ui/status-badge'
import { ShowcaseSection, Specimen, SpecimenRow } from './section-header'

// Every kept Badge variant (D-14); info, admin and manager are back since the 3.2 tokens pass AA (D-02).
export function BadgesSection() {
  return (
    <ShowcaseSection
      id="badges"
      title="Badges"
      intro="De courtes étiquettes pour l'état d'un cours, d'un devoir, d'un contenu ou le rôle d'une personne."
      components="Badge, StatusBadge"
    >
      <div className="space-y-6">
        <SpecimenRow title="Badge">
          <Specimen name="default">
            <Badge>Nouveau</Badge>
          </Specimen>
          <Specimen name="secondary">
            <Badge variant="secondary">Archivé</Badge>
          </Specimen>
          <Specimen name="outline">
            <Badge variant="outline">Facultatif</Badge>
          </Specimen>
          <Specimen name="destructive">
            <Badge variant="destructive">En retard</Badge>
          </Specimen>
        </SpecimenRow>
        <SpecimenRow title="Couleurs d'état">
          <Specimen name="success">
            <Badge variant="success">Publié</Badge>
          </Specimen>
          <Specimen name="warning">
            <Badge variant="warning">En attente</Badge>
          </Specimen>
          <Specimen name="info">
            <Badge variant="info">Information</Badge>
          </Specimen>
          <Specimen name="accent">
            <Badge variant="accent">À la une</Badge>
          </Specimen>
        </SpecimenRow>
        <SpecimenRow title="Teintes douces">
          <Specimen name="soft-primary">
            <Badge variant="soft-primary">Recommandé</Badge>
          </Specimen>
          <Specimen name="soft-success">
            <Badge variant="soft-success">Terminé</Badge>
          </Specimen>
          <Specimen name="soft-warning">
            <Badge variant="soft-warning">Bientôt dû</Badge>
          </Specimen>
          <Specimen name="soft-destructive">
            <Badge variant="soft-destructive">Refusé</Badge>
          </Specimen>
          <Specimen name="soft-info">
            <Badge variant="soft-info">En cours</Badge>
          </Specimen>
          <Specimen name="soft-accent">
            <Badge variant="soft-accent">Populaire</Badge>
          </Specimen>
        </SpecimenRow>
        <SpecimenRow title="Rôles">
          <Specimen name="teacher">
            <Badge variant="teacher">Enseignant</Badge>
          </Specimen>
          <Specimen name="student">
            <Badge variant="student">Apprenant</Badge>
          </Specimen>
          <Specimen name="admin">
            <Badge variant="admin">Administrateur</Badge>
          </Specimen>
          <Specimen name="manager">
            <Badge variant="manager">Gestionnaire</Badge>
          </Specimen>
        </SpecimenRow>
        <SpecimenRow title="Tailles et options">
          <Specimen name='size="sm"'>
            <Badge size="sm">Petit</Badge>
          </Specimen>
          <Specimen name='size="default"'>
            <Badge>Normal</Badge>
          </Specimen>
          <Specimen name='size="lg"'>
            <Badge size="lg">Grand</Badge>
          </Specimen>
          <Specimen name="dot">
            <Badge variant="soft-success" dot>
              En ligne
            </Badge>
          </Specimen>
          <Specimen name="icon">
            <Badge variant="outline" icon={<Clock className="h-3 w-3" />}>
              45 min
            </Badge>
          </Specimen>
          <Specimen name="icon">
            <Badge variant="soft-success" icon={<CheckCircle2 className="h-3 w-3" />}>
              Validé
            </Badge>
          </Specimen>
        </SpecimenRow>
        <SpecimenRow title="Statut dans le plan de cours">
          <Specimen name="draft">
            <StatusBadge variant="draft">Brouillon</StatusBadge>
          </Specimen>
          <Specimen name="hidden">
            <StatusBadge variant="hidden">Niveau 3 : invisible pour les apprenants</StatusBadge>
          </Specimen>
          <Specimen name="due-soon">
            <StatusBadge variant="due-soon">Aujourd'hui</StatusBadge>
          </Specimen>
          <Specimen name="due-later">
            <StatusBadge variant="due-later">Dans 12 jours</StatusBadge>
          </Specimen>
        </SpecimenRow>
      </div>
    </ShowcaseSection>
  )
}
