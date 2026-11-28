import { Badge } from '~/components/ui/badge'
import { StatusBadge } from '~/components/ui/status-badge'
import { ShowcaseSection } from './section-header'

// Only the variants the product uses (UI-SPEC P7, U-06).
export function BadgesSection() {
  return (
    <ShowcaseSection
      id="badges"
      title="Badges"
      intro="De courtes étiquettes pour l'état d'un cours, d'un devoir ou d'un contenu."
      components="Badge, StatusBadge"
    >
      <div className="space-y-6">
        <div>
          <h3 className="text-base font-bold mb-4">Badge</h3>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>Nouveau</Badge>
            <Badge variant="secondary">Archivé</Badge>
            <Badge variant="outline">Facultatif</Badge>
            <Badge variant="success">Publié</Badge>
            <Badge variant="warning">En attente</Badge>
            <Badge variant="destructive">En retard</Badge>
          </div>
        </div>
        <div>
          <h3 className="text-base font-bold mb-4">Statut dans le plan de cours</h3>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge variant="draft">Brouillon</StatusBadge>
            <StatusBadge variant="hidden">Niveau 3 : invisible pour les apprenants</StatusBadge>
            <StatusBadge variant="due-soon">Aujourd'hui</StatusBadge>
            <StatusBadge variant="due-later">Dans 12 jours</StatusBadge>
          </div>
        </div>
      </div>
    </ShowcaseSection>
  )
}
