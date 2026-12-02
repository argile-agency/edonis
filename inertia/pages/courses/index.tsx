import { Head, Link, router } from '@inertiajs/react'
import { useState } from 'react'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '~/components/ui/card'
import { Badge } from '~/components/ui/badge'
import { EmptyState } from '~/components/ui/empty-state'
import { courseStatusLabel, courseStatusVariant } from '~/lib/course_status'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select'
import { Book, Calendar, Users, Search, Plus } from 'lucide-react'
import AppLayout from '~/components/layout/app-layout'

interface Instructor {
  id: number
  fullName: string
  email: string
}

interface Course {
  id: number
  code: string
  title: string
  description: string | null
  status: 'draft' | 'published' | 'archived'
  visibility: 'public' | 'private' | 'unlisted'
  category: string | null
  level: string | null
  thumbnailUrl: string | null
  enrolledCount: number
  startDate: string | null
  endDate: string | null
  estimatedHours: number | null
  instructor: Instructor
  canEnroll: boolean
}

interface PaginationMeta {
  total: number
  perPage: number
  currentPage: number
  lastPage: number
  firstPage: number
  hasMorePages: boolean
}

interface PaginatedCourses {
  data: Course[]
  meta: PaginationMeta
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

interface Category {
  id: number
  name: string
  slug: string
}

interface Props {
  courses: PaginatedCourses
  categories: Category[]
  filters: {
    status?: string
    category?: string
    search?: string
  }
  auth: {
    user: any
  }
  appSettings: AppSettings | null
  menus: {
    header: MenuItem[]
    footer: MenuItem[]
    userMenu: MenuItem[]
  }
}

export default function CoursesIndex({
  courses,
  categories,
  filters,
  auth,
  appSettings,
  menus,
}: Props) {
  const [search, setSearch] = useState(filters.search || '')
  const [status, setStatus] = useState(filters.status || '')
  const [category, setCategory] = useState(filters.category || '')

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    router.get('/courses', { search, status, category }, { preserveState: true })
  }

  const handleFilterChange = (filterType: string, value: string) => {
    const newFilters: any = { search }

    if (filterType === 'status') {
      setStatus(value)
      newFilters.status = value
    } else if (filterType === 'category') {
      setCategory(value)
      newFilters.category = value
    }

    router.get('/courses', newFilters, { preserveState: true })
  }

  const canCreateCourse = auth.user.roles.some((role) =>
    ['admin', 'manager', 'teacher'].includes(role.slug)
  )
  const hasFilters = Boolean(filters.search || filters.status || filters.category)

  return (
    <>
      <Head title="Cours" />

      <AppLayout user={auth.user} appSettings={appSettings} menus={menus}>
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold">Cours</h1>
            <p className="text-muted-foreground mt-2">Parcourez et gérez vos cours</p>
          </div>
          {canCreateCourse && (
            <Button asChild className="font-bold">
              <Link href="/courses/create">
                <Plus aria-hidden="true" />
                Nouveau cours
              </Link>
            </Button>
          )}
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <form onSubmit={handleSearch} className="flex gap-4">
              <div className="flex-1">
                <Input
                  type="text"
                  leftElement={<Search className="h-4 w-4" />}
                  aria-label="Rechercher un cours"
                  placeholder="Rechercher un cours..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={status} onValueChange={(value) => handleFilterChange('status', value)}>
                <SelectTrigger className="w-[180px]" aria-label="Filtrer par statut">
                  <SelectValue placeholder="Statut" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les statuts</SelectItem>
                  <SelectItem value="draft">Brouillon</SelectItem>
                  <SelectItem value="published">Publié</SelectItem>
                  <SelectItem value="archived">Archivé</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={category || 'all'}
                onValueChange={(value) =>
                  handleFilterChange('category', value === 'all' ? '' : value)
                }
              >
                <SelectTrigger className="w-[180px]" aria-label="Filtrer par catégorie">
                  <SelectValue placeholder="Catégorie" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les catégories</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id.toString()}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit">Rechercher</Button>
            </form>
          </CardContent>
        </Card>

        {/* Courses Grid */}
        {courses.data.length === 0 ? (
          <EmptyState
            icon={Book}
            title="Aucun cours trouvé"
            description={
              hasFilters
                ? 'Essayez de modifier vos filtres'
                : 'Commencez par créer votre premier cours'
            }
            action={
              canCreateCourse && !hasFilters ? (
                <Button asChild className="font-bold">
                  <Link href="/courses/create">Nouveau cours</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {courses.data.map((course) => (
              <Card key={course.id} variant="interactive" className="flex flex-col">
                <CardHeader>
                  <div className="flex justify-between items-start mb-2">
                    <Badge variant={courseStatusVariant(course.status)}>
                      {courseStatusLabel(course.status)}
                    </Badge>
                    <span className="text-sm text-muted-foreground">{course.code}</span>
                  </div>
                  <CardTitle className="line-clamp-2">{course.title}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {course.description || 'Pas de description'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1">
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center text-muted-foreground">
                      <Users className="mr-2 h-4 w-4" />
                      {course.enrolledCount} étudiants inscrits
                    </div>
                    {course.estimatedHours && (
                      <div className="flex items-center text-muted-foreground">
                        <Calendar className="mr-2 h-4 w-4" />
                        {course.estimatedHours}h estimées
                      </div>
                    )}
                    <div className="text-muted-foreground">
                      Instructeur: {course.instructor.fullName}
                    </div>
                    {course.category && <Badge variant="soft-primary">{course.category}</Badge>}
                    {course.level && <Badge variant="outline">{course.level}</Badge>}
                  </div>
                </CardContent>
                <CardFooter>
                  <Button asChild variant="outline" className="w-full font-normal">
                    <Link href={`/courses/${course.id}`}>Voir le cours</Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}

        {/* Pagination */}
        {courses.meta.lastPage > 1 && (
          <div className="mt-8 flex justify-center gap-2">
            {Array.from({ length: courses.meta.lastPage }, (_, i) => i + 1).map((page) => (
              <Button
                key={page}
                variant={page === courses.meta.currentPage ? 'default' : 'outline'}
                className={page === courses.meta.currentPage ? undefined : 'font-normal'}
                aria-current={page === courses.meta.currentPage ? 'page' : undefined}
                onClick={() =>
                  router.get('/courses', { ...filters, page }, { preserveState: true })
                }
              >
                {page}
              </Button>
            ))}
          </div>
        )}
      </AppLayout>
    </>
  )
}
