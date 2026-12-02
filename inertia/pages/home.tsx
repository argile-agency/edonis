import { Head, Link } from '@inertiajs/react'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Badge } from '~/components/ui/badge'
import { Progress } from '~/components/ui/progress'
import AppHeader from '~/components/layout/app-header'
import AppFooter from '~/components/layout/app-footer'
import {
  BookOpen,
  GraduationCap,
  Users,
  TrendingUp,
  Calendar,
  Bell,
  Award,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  PlusCircle,
} from 'lucide-react'
import { isSafeImageSrc } from '~/lib/safe_url'
import { courseStatusLabel, courseStatusVariant } from '~/lib/course_status'

interface Role {
  id: number
  name: string
  slug: string
}

interface User {
  id: number
  fullName: string | null
  email: string
  roles: Role[]
}

interface AppSettings {
  appName: string
  appLogoUrl: string | null
  primaryColor: string
  welcomeMessage: string | null
  heroTitle: string | null
  heroSubtitle: string | null
  showPublicCourses: boolean
  allowRegistration: boolean
  announcementText?: string | null
  heroImageUrl?: string | null
  contactEmail?: string | null
  supportUrl?: string | null
  socialLinks?: Record<string, string | null> | null
}

// Plain text only; the contact email (first occurrence) becomes a mailto link.
function AnnouncementText({ text, email }: { text: string; email: string | null | undefined }) {
  const at = email ? text.indexOf(email) : -1
  if (!email || at === -1) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <a href={'mailto:' + email} className="font-medium underline underline-offset-4">
        {email}
      </a>
      {text.slice(at + email.length)}
    </>
  )
}

interface MenuItem {
  id: number
  label: string
  url: string
  icon: string | null
  children: MenuItem[]
}

interface DashboardData {
  enrolledCourses?: Array<{
    id: number
    code: string
    title: string
    progress: number
    lastAccess: string
    currentChapter: string
  }>
  upcomingDeadlines?: Array<{
    id: number
    title: string
    courseTitle: string
    dueDate: string
    daysRemaining: number
  }>
  stats?: {
    coursesCompleted: number
    hoursLearned: number
    averageGrade: number
    totalStudents?: number
    activeCourses?: number
    averageCompletion?: number
  }
  notifications?: Array<{
    id: number
    type: string
    title: string
    message: string
    icon: string
  }>
  myCourses?: Array<{
    id: number
    code: string
    title: string
    enrolledCount: number
    status: string
  }>
  pendingWork?: Array<{
    id: number
    title: string
    courseTitle: string
    submissionsCount: number
  }>
}

interface Props {
  auth: {
    user: User | null
  }
  appSettings: AppSettings | null
  menus: {
    header: MenuItem[]
    footer: MenuItem[]
    userMenu: MenuItem[]
  }
  dashboardData?: DashboardData
}

export default function Home({ auth, appSettings, menus, dashboardData }: Props) {
  const user = auth.user
  const settings: AppSettings = appSettings || {
    appName: 'Edonis LMS',
    appLogoUrl: null,
    primaryColor: '#5046E5',
    welcomeMessage: 'Bienvenue sur notre plateforme',
    heroTitle: 'Apprenez à votre rythme',
    heroSubtitle: 'Découvrez nos cours en ligne',
    showPublicCourses: true,
    allowRegistration: true,
    announcementText: null,
    heroImageUrl: null,
    contactEmail: null,
    supportUrl: null,
    socialLinks: null,
  }
  // SQLite/MySQL may send 0/1, never compare with !== false.
  const registrationOpen = !appSettings || Boolean(appSettings.allowRegistration)
  const announcement = settings.announcementText?.trim()
  const contactEmail = settings.contactEmail?.trim()

  // Déterminer le rôle principal de l'utilisateur
  const isStudent = user?.roles?.some((r) => r.slug === 'student')
  const isInstructor = user?.roles?.some((r) => ['manager', 'teacher'].includes(r.slug))
  const isAdmin = user?.roles?.some((r) => r.slug === 'admin')

  return (
    <>
      <Head title="Accueil" />

      <div className="min-h-screen bg-background flex flex-col">
        {/* Header avec menu dynamique */}
        <AppHeader user={user} appSettings={appSettings} menus={menus} />

        {announcement && (
          <div role="region" aria-label="Annonce" className="border-b bg-primary/10">
            <p className="container mx-auto px-4 py-2 text-center text-sm">
              <AnnouncementText text={announcement} email={contactEmail} />
            </p>
          </div>
        )}

        {/* Contenu principal basé sur le rôle; flex-1 keeps the footer at the bottom on short pages */}
        <main id="main-content" tabIndex={-1} className="flex-1">
          {!user && <PublicHomePage settings={settings} registrationOpen={registrationOpen} />}
          {user && isStudent && <StudentHomePage user={user} data={dashboardData} />}
          {user && isInstructor && <InstructorHomePage user={user} data={dashboardData} />}
          {user && isAdmin && !isStudent && !isInstructor && <AdminHomePage user={user} />}
        </main>

        <AppFooter appSettings={settings} menus={menus} />
      </div>
    </>
  )
}

// Page d'accueil pour visiteurs non connectés
function PublicHomePage({
  settings,
  registrationOpen,
}: {
  settings: AppSettings
  registrationOpen: boolean
}) {
  return (
    <div className="container mx-auto px-4">
      {/* Hero Section */}
      <section className="py-20 text-center">
        <h1 className="text-4xl font-bold mb-6">{settings.heroTitle}</h1>
        <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
          {settings.heroSubtitle}
        </p>
        <div className="flex gap-4 justify-center">
          {registrationOpen && (
            <Button asChild size="lg" className="font-bold">
              <Link href="/register">Commencer maintenant</Link>
            </Button>
          )}
          <Button asChild size="lg" variant="outline" className="font-normal">
            <Link href="/courses">Explorer les cours</Link>
          </Button>
        </div>
        {isSafeImageSrc(settings.heroImageUrl) && (
          <img
            src={settings.heroImageUrl}
            alt=""
            className="mx-auto mt-12 w-full max-w-4xl rounded-lg border object-cover max-h-96"
            loading="eager"
          />
        )}
      </section>

      {/* Features */}
      <section className="py-16">
        <h2 className="text-3xl font-bold text-center mb-12">Pourquoi nous choisir ?</h2>
        <div className="grid md:grid-cols-3 gap-8">
          <Card>
            <CardHeader>
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <BookOpen className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Cours de qualité</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">Constructeur de cours par glisser-déposer</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <ClipboardCheck className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Évaluations</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">Devoirs, rubriques et carnet de notes pondéré</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Communauté</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Rejoignez une communauté d'apprenants passionnés
              </p>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  )
}

// Dashboard étudiant
function StudentHomePage({ user, data }: { user: User; data?: DashboardData }) {
  const courses = data?.enrolledCourses || []
  const deadlines = data?.upcomingDeadlines || []
  const stats = data?.stats || { coursesCompleted: 0, hoursLearned: 0, averageGrade: 0 }
  const notifications = data?.notifications || []

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Bonjour, {user.fullName || user.email} 👋</h1>
        <p className="text-muted-foreground">Voici un aperçu de votre progression</p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Mes cours en cours */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Mes cours en cours
            </CardTitle>
            <CardDescription>Continuez là où vous vous êtes arrêté</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {courses.length > 0 ? (
                courses.slice(0, 3).map((course) => (
                  <Link key={course.id} href={`/courses/${course.id}`} className="block">
                    <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted transition cursor-pointer">
                      <div>
                        <h3 className="font-semibold">{course.title}</h3>
                        <p className="text-sm text-muted-foreground">{course.currentChapter}</p>
                      </div>
                      <div className="text-right">
                        <Badge variant="soft-primary">{course.progress}% complété</Badge>
                        <Progress
                          value={course.progress}
                          className="w-32 h-2 mt-2"
                          aria-label="Progression du cours"
                        />
                      </div>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Vous n'êtes inscrit à aucun cours pour le moment
                </p>
              )}
              <Button asChild variant="outline" className="w-full my-2">
                <Link href="/courses">
                  {courses.length > 0 ? 'Voir tous mes cours' : 'Découvrir les cours'}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Prochaines échéances */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Prochaines échéances
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {deadlines.length > 0 ? (
                deadlines.map((deadline) => (
                  <div key={deadline.id} className="p-3 bg-muted rounded-lg">
                    <p className="font-medium text-sm">{deadline.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Dans {deadline.daysRemaining} jour{deadline.daysRemaining > 1 ? 's' : ''}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Aucune échéance à venir
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Statistiques */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Vos statistiques
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm">Cours complétés</span>
                  <span className="text-sm font-bold">{stats.coursesCompleted}</span>
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm">Heures d'apprentissage</span>
                  <span className="text-sm font-bold">{stats.hoursLearned}h</span>
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm">Moyenne générale</span>
                  <span className="text-sm font-bold">{stats.averageGrade}%</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notifications récentes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {notifications.length > 0 ? (
                notifications.map((notif) => (
                  <div key={notif.id} className="flex items-start gap-3 p-3 bg-muted rounded-lg">
                    {notif.icon === 'FileText' && (
                      <FileText className="h-5 w-5 mt-0.5 text-primary" />
                    )}
                    {notif.icon === 'Award' && <Award className="h-5 w-5 mt-0.5 text-primary" />}
                    <div>
                      <p className="text-sm font-medium">{notif.title}</p>
                      <p className="text-xs text-muted-foreground">{notif.message}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Aucune notification
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// Dashboard instructeur
function InstructorHomePage({ user, data }: { user: User; data?: DashboardData }) {
  const myCourses = data?.myCourses || []
  const pendingWork = data?.pendingWork || []
  const stats = data?.stats || { totalStudents: 0, activeCourses: 0, averageCompletion: 0 }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Tableau de bord instructeur</h1>
        <p className="text-muted-foreground">Gérez vos cours et étudiants</p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Mes cours */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Mes cours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {myCourses.length > 0 ? (
                myCourses.map((course) => (
                  <Link key={course.id} href={`/courses/${course.id}`} className="block">
                    <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted transition cursor-pointer">
                      <div>
                        <h3 className="font-semibold">{course.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          {course.enrolledCount} étudiant{course.enrolledCount > 1 ? 's' : ''}{' '}
                          inscrit{course.enrolledCount > 1 ? 's' : ''}
                        </p>
                      </div>
                      <Badge variant={courseStatusVariant(course.status)}>
                        {courseStatusLabel(course.status)}
                      </Badge>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Vous n'avez aucun cours pour le moment
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* À corriger */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Travaux à corriger
              {pendingWork.length > 0 && (
                <Badge variant="destructive" className="ml-auto">
                  {pendingWork.reduce((sum, work) => sum + work.submissionsCount, 0)}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingWork.length > 0 ? (
                pendingWork.map((work) => (
                  <div key={work.id} className="p-3 bg-muted rounded-lg">
                    <p className="font-medium text-sm">{work.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {work.submissionsCount} soumission{work.submissionsCount > 1 ? 's' : ''} en
                      attente
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Aucun travail à corriger
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Statistiques */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Statistiques
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm">Total étudiants</span>
                  <span className="text-sm font-bold">{stats.totalStudents}</span>
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm">Cours actifs</span>
                  <span className="text-sm font-bold">{stats.activeCourses}</span>
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm">Taux de complétion moyen</span>
                  <span className="text-sm font-bold">{stats.averageCompletion}%</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// Page d'accueil admin - simple et accueillante
function AdminHomePage({ user }: { user: User }) {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Bienvenue, {user.fullName || user.email}</h1>
        <p className="text-muted-foreground">
          Accédez rapidement aux fonctionnalités d'administration
        </p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Link href="/dashboard">
          <Card variant="interactive" className="h-full">
            <CardHeader>
              <LayoutDashboard className="h-8 w-8 text-primary mb-2" />
              <CardTitle>Tableau de bord</CardTitle>
              <CardDescription>Vue d'ensemble et statistiques</CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/admin/users">
          <Card variant="interactive" className="h-full">
            <CardHeader>
              <Users className="h-8 w-8 text-primary mb-2" />
              <CardTitle>Utilisateurs</CardTitle>
              <CardDescription>Gérer les utilisateurs et rôles</CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/courses">
          <Card variant="interactive" className="h-full">
            <CardHeader>
              <BookOpen className="h-8 w-8 text-primary mb-2" />
              <CardTitle>Cours</CardTitle>
              <CardDescription>Gérer les cours et contenus</CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </div>
  )
}
