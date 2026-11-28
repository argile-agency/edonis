import { Head, Link, router } from '@inertiajs/react'
import { useState, type ReactNode } from 'react'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Badge } from '~/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '~/components/ui/alert-dialog'
import {
  ChevronLeft,
  CheckCircle,
  Users,
  Calendar,
  Clock,
  BookOpen,
  Play,
  FileText,
  Settings,
  Info,
  Send,
  Eye,
} from 'lucide-react'
import AppLayout from '~/components/layout/app-layout'
import { OutlineRow } from '~/components/builder/builder-row'
import { CourseEditor } from '~/components/builder/course-editor'
import { buildRows, type BuilderContent, type BuilderSection } from '~/lib/builder_tree'

interface Instructor {
  id: number
  fullName: string
  email: string
}

interface CoursePermission {
  id: number
  userId: number
  permissionLevel: 'view' | 'edit' | 'manage'
  roleInCourse: string | null
  user: {
    id: number
    fullName: string
    email: string
  }
}

interface Course {
  id: number
  code: string
  title: string
  description: string | null
  objectives: string | null
  status: 'draft' | 'published' | 'archived'
  visibility: 'public' | 'private' | 'unlisted'
  maxStudents: number | null
  allowEnrollment: boolean
  isFeatured: boolean
  startDate: string | null
  endDate: string | null
  category: string | null
  level: string | null
  language: string
  estimatedHours: number | null
  tags: string[] | null
  enrolledCount: number
  completedCount: number
  averageRating: number | null
  createdAt: string
  instructor: Instructor
  permissions: CoursePermission[]
  canEnroll: boolean
}

interface Props {
  course: Course
  sections: BuilderSection[]
  contents: BuilderContent[]
  trash: { count: number; retentionDays: number } | null
  permissions: {
    canEdit: boolean
    canManage: boolean
  }
  isEnrolled: boolean
  courseEditing?: { courseId: number; canEdit: boolean }
  editMode: boolean
  auth: {
    user: any
  }
  appSettings: any
  menus: any
}

export default function ShowCourse({
  course,
  sections,
  contents,
  trash,
  permissions,
  isEnrolled,
  courseEditing,
  editMode,
  auth,
  appSettings,
  menus,
}: Props) {
  const [tab, setTab] = useState('course')
  const [expanded, setExpanded] = useState(() => new Set(sections.map((s) => s.id)))
  const toggleExpanded = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // Theme badge variants: the raw green/yellow fills failed WCAG AA with white text
  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'published':
        return 'success'
      case 'draft':
        return 'warning'
      case 'archived':
        return 'secondary'
      default:
        return 'outline'
    }
  }

  const statusLabels: Record<string, string> = {
    draft: 'Brouillon',
    published: 'Publié',
    archived: 'Archivé',
  }

  const formatDate = (date: string | null) => {
    if (!date) return 'Non défini'
    return new Date(date).toLocaleDateString('fr-FR')
  }

  const outline = (
    <ul aria-label="Plan du cours">
      {buildRows(sections, contents, expanded).map((row) => (
        <OutlineRow
          key={row.key}
          row={row}
          courseId={course.id}
          expanded={row.kind === 'section' ? !row.collapsed : undefined}
          onToggleExpanded={row.kind === 'section' ? () => toggleExpanded(row.id) : undefined}
        />
      ))}
    </ul>
  )

  const emptyCard = (
    icon: 'learner' | 'editor',
    title: string,
    body: string,
    action?: ReactNode
  ) => {
    const Icon = icon === 'learner' ? BookOpen : FileText
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Icon className="mx-auto mb-4 h-12 w-12 text-muted-foreground" aria-hidden="true" />
          <h2 className="mb-2 text-base font-bold">{title}</h2>
          <p className="mb-4 text-sm text-muted-foreground">{body}</p>
          {action}
        </CardContent>
      </Card>
    )
  }

  // The edit-mode flag is global: also require this course's toggle right and the server trash prop.
  const editable = editMode && courseEditing?.canEdit === true && trash !== null

  let courseBody: ReactNode
  if (editable) {
    // Props passed straight through: the editor's resync effect compares their identity.
    courseBody = (
      <CourseEditor
        course={course}
        sections={sections}
        contents={contents}
        trash={trash}
        expanded={expanded}
        setExpanded={setExpanded}
      />
    )
  } else if (permissions.canEdit) {
    courseBody = (
      <>
        {courseEditing?.canEdit && (
          <div className="mb-4 flex min-h-10 items-start gap-2 rounded-md border p-3 text-sm text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              Activez « Mode d'édition » dans l'en-tête pour ajouter, renommer, déplacer ou publier
              du contenu.
            </p>
          </div>
        )}
        {sections.length === 0
          ? emptyCard(
              'editor',
              'Aucun contenu',
              "Activez « Mode d'édition » dans l'en-tête pour ajouter la première section."
            )
          : outline}
      </>
    )
  } else if (sections.length > 0) {
    courseBody = outline
  } else if (isEnrolled) {
    courseBody = emptyCard(
      'learner',
      'Aucun contenu disponible',
      "Le contenu de ce cours n'est pas encore disponible. Revenez plus tard."
    )
  } else {
    courseBody = emptyCard(
      'learner',
      'Contenu réservé aux participants',
      course.canEnroll
        ? 'Inscrivez-vous à ce cours pour accéder à son contenu.'
        : 'Les inscriptions à ce cours sont fermées.',
      course.canEnroll && (
        <Link href={`/courses/${course.id}/enroll`}>
          <Button className="font-bold">S'inscrire</Button>
        </Link>
      )
    )
  }

  return (
    <>
      <Head title={course.title} />

      <AppLayout user={auth.user} appSettings={appSettings} menus={menus}>
        <div className="mb-6">
          <Link href="/courses">
            <Button variant="ghost" size="sm" className="font-normal">
              <ChevronLeft className="mr-2 h-4 w-4" />
              Retour aux cours
            </Button>
          </Link>
        </div>

        <div className="mb-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <Badge variant={getStatusVariant(course.status)}>
                  {statusLabels[course.status] ?? course.status}
                </Badge>
                <span className="text-sm text-muted-foreground">{course.code}</span>
              </div>
              <h1 className="text-3xl font-bold mb-2">{course.title}</h1>
              <p className="text-muted-foreground">Par {course.instructor.fullName}</p>
            </div>

            <div className="flex gap-2">
              {isEnrolled && !permissions.canEdit && (
                <Link href={`/courses/${course.id}/learn`}>
                  <Button variant="default" className="font-bold">
                    <Play className="mr-2 h-4 w-4" />
                    Commencer
                  </Button>
                </Link>
              )}

              {permissions.canEdit && course.status === 'draft' && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="default" className="font-bold">
                      <Send className="mr-2 h-4 w-4" />
                      Publier
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Publier ce cours ?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Le cours sera publié et deviendra accessible aux étudiants selon les
                        paramètres de visibilité. Assurez-vous que le contenu est prêt avant de
                        publier.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annuler</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() =>
                          router.put(
                            `/courses/${course.id}`,
                            { status: 'published' },
                            // Without it the page remounts and drops the editor's save queue.
                            { preserveState: true, preserveScroll: true }
                          )
                        }
                        className="bg-success text-success-foreground hover:bg-[hsl(var(--success)/0.9)]"
                      >
                        Publier le cours
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}

              {permissions.canEdit && (
                <Link href={`/courses/${course.id}/learn`}>
                  <Button variant="outline" className="gap-2 font-normal">
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    Aperçu
                  </Button>
                </Link>
              )}

              {permissions.canEdit && (
                <Link href={`/courses/${course.id}/edit`}>
                  <Button variant="outline" className="font-normal">
                    <Settings className="mr-2 h-4 w-4" />
                    Paramètres
                  </Button>
                </Link>
              )}

              {permissions.canManage && (
                <>
                  <Button asChild variant="outline" className="font-normal">
                    <Link href={`/courses/${course.id}/enrollment-methods`}>
                      Méthodes d'inscription
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="font-normal">
                    <Link href={`/courses/${course.id}/groups`}>Groupes</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>

        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList aria-label="Onglets du cours">
            <TabsTrigger value="course" className="gap-2 font-normal">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Cours
            </TabsTrigger>
            <TabsTrigger value="info" className="gap-2 font-normal">
              <Info className="h-4 w-4" aria-hidden="true" />
              Informations
            </TabsTrigger>
            <TabsTrigger value="participants" className="gap-2 font-normal">
              <Users className="h-4 w-4" aria-hidden="true" />
              Participants ({course.enrolledCount})
            </TabsTrigger>
          </TabsList>

          {/* forceMount: the save queue and its leave guard must survive a tab change */}
          <TabsContent value="course" forceMount className="mt-6 data-[state=inactive]:hidden">
            {courseBody}
          </TabsContent>

          {/* Tab: Informations */}
          <TabsContent value="info" className="mt-6">
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Description</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {course.description ? (
                      <p className="text-muted-foreground whitespace-pre-line">
                        {course.description}
                      </p>
                    ) : (
                      <p className="text-muted-foreground italic">Aucune description</p>
                    )}
                  </CardContent>
                </Card>

                {course.objectives && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Objectifs d'apprentissage</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-muted-foreground whitespace-pre-line">
                        {course.objectives}
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>

              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Informations</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-start gap-3">
                      <Users className="h-5 w-5 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-sm font-medium">Étudiants inscrits</p>
                        <p className="text-2xl font-bold">{course.enrolledCount}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <CheckCircle className="h-5 w-5 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-sm font-medium">Complétés</p>
                        <p className="text-2xl font-bold">{course.completedCount}</p>
                      </div>
                    </div>

                    {course.estimatedHours && (
                      <div className="flex items-start gap-3">
                        <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
                        <div>
                          <p className="text-sm font-medium">Durée estimée</p>
                          <p className="text-2xl font-bold">{course.estimatedHours}h</p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-3">
                      <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-sm font-medium">Période</p>
                        <p className="text-sm">{formatDate(course.startDate)}</p>
                        <p className="text-xs text-muted-foreground">
                          au {formatDate(course.endDate)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {permissions.canManage && course.permissions && course.permissions.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Permissions</CardTitle>
                      <CardDescription>Autres instructeurs</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {course.permissions.map((perm) => (
                          <div key={perm.id} className="flex items-center justify-between text-sm">
                            <div>
                              <p className="font-medium">{perm.user.fullName}</p>
                              <p className="text-xs text-muted-foreground">{perm.roleInCourse}</p>
                            </div>
                            <Badge variant="outline" className="text-xs">
                              {perm.permissionLevel}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          {/* Tab: Participants */}
          <TabsContent value="participants" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Participants du cours</CardTitle>
                <CardDescription>
                  {course.enrolledCount} étudiant{course.enrolledCount > 1 ? 's' : ''} inscrit
                  {course.enrolledCount > 1 ? 's' : ''}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {permissions.canManage && (
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" className="font-normal">
                      <Link href={`/courses/${course.id}/enrollment-methods`}>
                        Méthodes d'inscription
                      </Link>
                    </Button>
                    <Button asChild variant="outline" className="font-normal">
                      <Link href={`/courses/${course.id}/groups`}>Groupes</Link>
                    </Button>
                  </div>
                )}
                <p className="text-muted-foreground text-center py-8">
                  La liste des participants sera affichée ici
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </AppLayout>
    </>
  )
}
