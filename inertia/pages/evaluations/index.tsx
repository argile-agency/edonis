import { Head, Link, router } from '@inertiajs/react'
import type { ComponentProps } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Label } from '~/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table'
import AppLayout from '~/components/layout/app-layout'

type LayoutProps = ComponentProps<typeof AppLayout>

interface Stats {
  total: number
  pending: number
  graded: number
}

interface EvaluationRow {
  id: number
  submittedAt: string | null
  isLate: boolean
  attemptNumber: number
  student: { id: number; fullName: string | null; email: string }
  assignment: { id: number; title: string }
  course: { id: number; title: string; code: string }
}

interface PaginationMeta {
  total: number
  perPage: number
  currentPage: number
  lastPage: number
}

type Sort = 'submitted_at' | 'student' | 'assignment'
type Direction = 'asc' | 'desc'

interface Filters {
  courseId: number | null
  assignmentId: number | null
  sort: Sort
  direction: Direction
}

interface Props {
  auth: { user: LayoutProps['user'] }
  appSettings: LayoutProps['appSettings']
  menus: LayoutProps['menus']
  submissions: { data: EvaluationRow[]; meta: PaginationMeta }
  stats: Stats
  filters: Filters
  courses: { id: number; title: string; code: string }[]
  assignments: { id: number; title: string; courseId: number }[]
}

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'submitted_at:asc', label: "Date de remise (plus ancienne d'abord)" },
  { value: 'submitted_at:desc', label: "Date de remise (plus récente d'abord)" },
  { value: 'student:asc', label: 'Étudiant' },
  { value: 'assignment:asc', label: 'Devoir' },
]

export default function EvaluationsIndex({
  auth,
  appSettings,
  menus,
  submissions,
  stats,
  filters,
  courses,
  assignments,
}: Props) {
  const query = {
    courseId: filters.courseId ?? '',
    assignmentId: filters.assignmentId ?? '',
    sort: filters.sort,
    direction: filters.direction,
  }
  const visit = (params: Record<string, string | number>) =>
    router.get('/evaluations', params, { preserveState: true })

  const assignmentOptions = filters.courseId
    ? assignments.filter((a) => a.courseId === filters.courseId)
    : assignments

  const formatDate = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString('fr-FR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '-'

  return (
    <>
      <Head title="Évaluations à corriger" />

      <AppLayout user={auth.user} appSettings={appSettings} menus={menus} width="wide">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Évaluations à corriger</h1>
          <p className="text-muted-foreground mt-2">
            Gérez et corrigez les devoirs et activités de vos étudiants
          </p>
        </div>

        {/* Statistiques */}
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">En attente</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">{stats.pending}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Corrigés</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.graded}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Activités à évaluer</CardTitle>
            <CardDescription>
              Travaux soumis par vos étudiants, en attente de correction
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Filtres */}
            <div className="flex flex-col gap-4 md:flex-row mb-6">
              <div className="flex-1 space-y-2">
                <Label htmlFor="filter-course">Cours</Label>
                <Select
                  value={filters.courseId ? String(filters.courseId) : 'all'}
                  onValueChange={(value) =>
                    visit({ ...query, courseId: value === 'all' ? '' : value, assignmentId: '' })
                  }
                >
                  <SelectTrigger id="filter-course">
                    <SelectValue placeholder="Tous les cours" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les cours</SelectItem>
                    {courses.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.code} - {c.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1 space-y-2">
                <Label htmlFor="filter-assignment">Devoir</Label>
                <Select
                  value={filters.assignmentId ? String(filters.assignmentId) : 'all'}
                  onValueChange={(value) =>
                    visit({ ...query, assignmentId: value === 'all' ? '' : value })
                  }
                >
                  <SelectTrigger id="filter-assignment">
                    <SelectValue placeholder="Tous les devoirs" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les devoirs</SelectItem>
                    {assignmentOptions.map((a) => (
                      <SelectItem key={a.id} value={String(a.id)}>
                        {a.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1 space-y-2">
                <Label htmlFor="filter-sort">Trier par</Label>
                <Select
                  value={`${filters.sort}:${filters.direction}`}
                  onValueChange={(value) => {
                    const [sort, direction] = value.split(':')
                    visit({ ...query, sort, direction })
                  }}
                >
                  <SelectTrigger id="filter-sort">
                    <SelectValue placeholder="Trier par" />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {submissions.data.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <p>Aucune évaluation en attente pour le moment</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Étudiant</TableHead>
                    <TableHead>Devoir</TableHead>
                    <TableHead>Cours</TableHead>
                    <TableHead>Remis le</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submissions.data.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="font-medium">{row.student.fullName || 'N/A'}</div>
                        <div className="text-sm text-muted-foreground">{row.student.email}</div>
                      </TableCell>
                      <TableCell>{row.assignment.title}</TableCell>
                      <TableCell>
                        {row.course.code} - {row.course.title}
                      </TableCell>
                      <TableCell>{formatDate(row.submittedAt)}</TableCell>
                      <TableCell>
                        {row.isLate ? (
                          <Badge variant="destructive">En retard</Badge>
                        ) : (
                          <Badge variant="secondary">À corriger</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/grades/courses/${row.course.id}`}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          Ouvrir le carnet de notes
                          <span className="sr-only">
                            {' '}
                            pour {row.student.fullName || row.student.email} ({row.assignment.title}
                            , tentative {row.attemptNumber})
                          </span>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {/* Pagination */}
            {submissions.meta.lastPage > 1 && (
              <div className="mt-8 flex justify-center gap-2">
                {Array.from({ length: submissions.meta.lastPage }, (_, i) => i + 1).map((page) => (
                  <Button
                    key={page}
                    variant={page === submissions.meta.currentPage ? 'default' : 'outline'}
                    aria-current={page === submissions.meta.currentPage ? 'page' : undefined}
                    onClick={() => visit({ ...query, page })}
                  >
                    {page}
                  </Button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </AppLayout>
    </>
  )
}
