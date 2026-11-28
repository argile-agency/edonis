import { Head } from '@inertiajs/react'
import { Button } from '~/components/ui/button'
import { ActionCard } from '~/components/ui/action-card'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Badge } from '~/components/ui/badge'
import { Avatar, AvatarFallback } from '~/components/ui/avatar'
import { Users, BookOpen, ClipboardList, Award, Info } from 'lucide-react'
import AppHeader from '~/components/layout/app-header'
import AppFooter from '~/components/layout/app-footer'

interface Role {
  id: number
  name: string
  slug: string
}

interface User {
  id: number
  fullName: string | null
  email: string
  avatarUrl: string | null
  studentId: string | null
  department: string | null
  roles: Role[]
}

interface AppSettings {
  appName: string
  appLogoUrl: string | null
  primaryColor: string
}

interface MenuItem {
  id: number
  label: string
  url: string
  icon: string | null
  children: MenuItem[]
}

interface Props {
  user: User
  canViewEvaluations: boolean
  auth: {
    user: User | null
  }
  appSettings: AppSettings | null
  menus: {
    header: MenuItem[]
    footer: MenuItem[]
    userMenu: MenuItem[]
  }
}

export default function Dashboard({ user, canViewEvaluations, auth, appSettings, menus }: Props) {
  const hasRole = (slug: string) => user.roles.some((role) => role.slug === slug)
  const isAdmin = hasRole('admin')
  const isManager = hasRole('manager')
  const isTeacher = hasRole('teacher')
  const isStudent = hasRole('student')

  return (
    <>
      <Head title="Dashboard" />

      <div className="min-h-screen bg-background flex flex-col">
        {/* Header */}
        <AppHeader user={auth.user} appSettings={appSettings} menus={menus} />

        {/* User Info Section */}
        <div className="border-b bg-card">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-12 w-12">
                <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                  {user.fullName?.charAt(0)?.toUpperCase() || user.email.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <h1 className="text-2xl font-bold">Bienvenue, {user.fullName || 'Utilisateur'}</h1>
                <p className="text-sm text-muted-foreground">{user.email}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <main id="main-content" className="flex-1 w-full container mx-auto px-4 py-8">
          {/* Info Box */}
          <Card className="border-primary/50 bg-primary/5 mb-8">
            <CardHeader>
              <div className="flex items-start gap-4">
                <Info className="h-6 w-6 text-primary flex-shrink-0 mt-1" />
                <div>
                  <CardTitle className="text-base mb-2">Bienvenue sur Edonis LMS !</CardTitle>
                  <CardDescription>
                    Ce tableau de bord sera enrichi au fur et à mesure du développement.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
          </Card>

          {/* Rôles */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Vos rôles</CardTitle>
              <CardDescription>Les rôles associés à votre compte</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {user.roles.map((role) => (
                  <Badge key={role.id} variant="default">
                    {role.name}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold mb-4">Actions rapides</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Admin Only */}
              {isAdmin && (
                <>
                  <ActionCard
                    href="/admin/users"
                    icon={Users}
                    tintClassName="bg-primary/10"
                    iconClassName="text-primary"
                    title="Gérer les utilisateurs"
                    description="CRUD complet des utilisateurs"
                  />

                  <ActionCard
                    href="/admin/courses"
                    icon={BookOpen}
                    tintClassName="bg-blue-100 dark:bg-blue-900"
                    iconClassName="text-blue-600 dark:text-blue-400"
                    title="Gérer les cours"
                    description="Administration des cours et catégories"
                  />
                </>
              )}

              {/* Manager */}
              {isManager && (
                <>
                  <ActionCard
                    href="/courses"
                    icon={BookOpen}
                    tintClassName="bg-blue-100 dark:bg-blue-900"
                    iconClassName="text-blue-600 dark:text-blue-400"
                    title="Superviser les cours"
                    description="Voir les cours de la filière"
                  />

                  {canViewEvaluations && (
                    <ActionCard
                      href="/evaluations"
                      icon={ClipboardList}
                      tintClassName="bg-purple-100 dark:bg-purple-900"
                      iconClassName="text-purple-600 dark:text-purple-400"
                      title="Évaluations"
                      description="Travaux à corriger dans mes cours"
                    />
                  )}
                </>
              )}

              {/* Teacher */}
              {isTeacher && (
                <>
                  <ActionCard
                    href="/courses/create"
                    icon={BookOpen}
                    tintClassName="bg-green-100 dark:bg-green-900"
                    iconClassName="text-green-600 dark:text-green-400"
                    title="Créer un cours"
                    description="Nouveau cours"
                  />

                  <ActionCard
                    href="/courses"
                    icon={BookOpen}
                    tintClassName="bg-blue-100 dark:bg-blue-900"
                    iconClassName="text-blue-600 dark:text-blue-400"
                    title="Mes cours"
                    description="Gérer mes cours"
                  />

                  {canViewEvaluations && (
                    <ActionCard
                      href="/evaluations"
                      icon={ClipboardList}
                      tintClassName="bg-purple-100 dark:bg-purple-900"
                      iconClassName="text-purple-600 dark:text-purple-400"
                      title="Évaluations"
                      description="Travaux à corriger dans mes cours"
                    />
                  )}
                </>
              )}

              {/* Student */}
              {isStudent && (
                <>
                  <ActionCard
                    href="/courses"
                    icon={BookOpen}
                    tintClassName="bg-indigo-100 dark:bg-indigo-900"
                    iconClassName="text-indigo-600 dark:text-indigo-400"
                    title="Mes cours"
                    description="Accéder à mes cours (à venir)"
                  />

                  <ActionCard
                    href="/grades"
                    icon={Award}
                    tintClassName="bg-yellow-100 dark:bg-yellow-900"
                    iconClassName="text-yellow-600 dark:text-yellow-400"
                    title="Mes notes"
                    description="Consulter mes résultats (à venir)"
                  />
                </>
              )}
            </div>
          </div>
        </main>
        <AppFooter appSettings={appSettings} menus={menus} />
      </div>
    </>
  )
}
