import { ClipboardCheck, FileCheck, TrendingUp } from 'lucide-react'
import { Card, CardContent } from '~/components/ui/card'
import { EmptyState } from '~/components/ui/empty-state'
import { Progress } from '~/components/ui/progress'
import { StatCard, MetricCard } from '~/components/ui/stat-card'
import { StatusBadge } from '~/components/ui/status-badge'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table'
import { ShowcaseSection } from './section-header'

// Fixed sample data: nothing is computed from today, so SSR and client renders match.
const LEARNERS = [
  { name: 'Amina Diallo', progress: 92 },
  { name: 'Jules Martin', progress: 64 },
  { name: 'Léa Bernard', progress: 31 },
]

export function DashboardSection() {
  return (
    <ShowcaseSection
      id="tableaux-de-bord"
      title="Tableaux de bord et chiffres"
      intro="Enseignants et responsables voient l'essentiel d'un coup d'œil : effectifs, copies à corriger, moyennes et progression."
      components="StatCard, MetricCard, Progress, Table, StatusBadge, EmptyState"
    >
      <div className="space-y-8">
        <div>
          <h3 className="text-base font-bold mb-4">Chiffres clés</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Participants" value={128} />
            <StatCard label="Actifs" value={112} valueClassName="text-success" />
            <StatCard label="Enseignants" value={6} valueClassName="text-info" />
            <StatCard label="Suspendus" value={3} valueClassName="text-destructive" />
          </div>
        </div>

        <div>
          <h3 className="text-base font-bold mb-4">Suivi du cours</h3>
          <div className="grid gap-4 md:grid-cols-3">
            <MetricCard title="Moyenne du cours" value="14,2 / 20" icon={TrendingUp}>
              <p className="mt-1 text-sm text-muted-foreground">Sur 24 copies notées</p>
            </MetricCard>
            <MetricCard title="Devoirs rendus" value="24 / 30" icon={FileCheck}>
              <Progress value={80} className="mt-2" aria-label="Devoirs rendus : 80 %" />
            </MetricCard>
            <MetricCard title="À corriger" value={5} valueClassName="text-warning-strong" />
          </div>
        </div>

        <div>
          <h3 className="text-base font-bold mb-4">Progression des apprenants</h3>
          <Card>
            <CardContent className="pt-6 space-y-4">
              {LEARNERS.map(({ name, progress }) => (
                <div key={name} className="flex items-center gap-4">
                  <span className="text-sm w-32 shrink-0">{name}</span>
                  <Progress
                    value={progress}
                    className="flex-1"
                    aria-label={`Progression de ${name} : ${progress} %`}
                  />
                  <span className="text-sm text-muted-foreground w-12 text-right">
                    {progress} %
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div>
          <h3 className="text-base font-bold mb-4">Devoirs à venir</h3>
          <Card>
            <Table>
              <TableCaption className="sr-only">Devoirs à venir</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Devoir</TableHead>
                  <TableHead>Cours</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>Exercices sur les boucles</TableCell>
                  <TableCell>Introduction à JavaScript</TableCell>
                  <TableCell>
                    <StatusBadge variant="due-soon">Dans 2 jours</StatusBadge>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Mini-projet : la calculatrice</TableCell>
                  <TableCell>Introduction à JavaScript</TableCell>
                  <TableCell>
                    <StatusBadge variant="due-later">Dans 12 jours</StatusBadge>
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Fiche de lecture</TableCell>
                  <TableCell>Français, niveau 2</TableCell>
                  <TableCell>
                    <StatusBadge variant="draft">Brouillon</StatusBadge>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Card>
        </div>

        <div>
          <h3 className="text-base font-bold mb-4">Quand il n'y a rien à afficher</h3>
          <EmptyState
            icon={ClipboardCheck}
            title="Aucune copie à corriger"
            description="Les nouveaux rendus apparaîtront ici dès qu'un apprenant déposera son travail."
          />
        </div>
      </div>
    </ShowcaseSection>
  )
}
