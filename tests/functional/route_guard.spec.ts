import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import router from '@adonisjs/core/services/router'
import type { ApiClient } from '@japa/api-client'
import CourseContent from '#models/course_content'
import CourseModule from '#models/course_module'
import type User from '#models/user'
import { createCourse, createUser } from '#tests/functional/helpers/factories'

/**
 * Route table guard. A new route fails here until someone decides, in this
 * file, who may call it:
 * - PUBLIC: no sign-in at all;
 * - SIGNED_IN: any signed-in user (self-service, or the controller checks a policy);
 * - everything else carries the `role` middleware, and the matrix below proves
 *   a student is refused on all of them and an unrelated teacher on every
 *   course-scoped one.
 */

const PUBLIC = [
  'GET /',
  'GET /about',
  'GET /auth/:provider/callback',
  'GET /auth/:provider/redirect',
  'GET /contact',
  'GET /login',
  'GET /privacy',
  'GET /register',
  'GET /showcase',
  'GET /two-factor/challenge',
  'POST /contact',
  'POST /login',
  'POST /register',
  'POST /two-factor/challenge',
  'POST /two-factor/challenge/recovery',
]

const SIGNED_IN = [
  // Own account
  'GET /dashboard',
  'POST /logout',
  'GET /user/two-factor',
  'POST /user/two-factor/enable',
  'POST /user/two-factor/confirm',
  'POST /user/two-factor/disable',
  'POST /user/two-factor/recovery',
  'GET /user/profile',
  'POST /user/profile',
  'POST /user/profile/password',
  'POST /user/profile/avatar',
  'DELETE /user/profile/avatar',
  'GET /user/settings',
  'PUT /user/settings',
  'DELETE /user/social-accounts/:id',
  'GET /user/account',
  'POST /user/account/export',
  'POST /user/account/accept-terms',
  'DELETE /user/account',
  // Learner side: the controller checks enrolment or a policy
  'GET /evaluations',
  'GET /grades',
  'GET /grades/courses/:id',
  'GET /courses',
  'GET /courses/:id',
  'GET /courses/:id/learn',
  'GET /courses/:id/outline',
  'GET /courses/:id/progress',
  'POST /contents/:contentId/progress',
  'POST /contents/:contentId/complete',
  'GET /files/:id/download',
  'GET /courses/:id/images/:fileId',
  'GET /courses/:id/enroll',
  'POST /courses/:id/enroll/key',
  'POST /courses/:id/enroll/self',
  'POST /courses/:id/enroll/request',
  'DELETE /enrollments/:enrollmentId',
  // Any role may hold an edit permission on a course: CoursePolicy decides
  'POST /courses/:id/images',
  'POST /courses/:id/images/import',
]

/** `role` routes a teacher may call without owning the course in the URL. */
const TEACHER_OWN = ['GET /courses/create', 'POST /courses', 'POST /edit-mode']

type Listed = { key: string; method: string; pattern: string; middleware: string[] }

function listRoutes(): Listed[] {
  return Object.values(router.toJSON())
    .flat()
    .flatMap((route) => {
      const middleware = [...route.middleware.all()].map((m) =>
        typeof m === 'function' ? m.name : ((m as { name?: string }).name ?? '')
      )
      return route.methods
        .filter((method) => method !== 'HEAD')
        .map((method) => ({
          key: `${method} ${route.pattern}`,
          method,
          pattern: route.pattern,
          middleware,
        }))
    })
}

const keys = (routes: Listed[]) => routes.map((r) => r.key).sort()

type Params = Record<string, number | string>

async function call(
  client: ApiClient,
  user: User,
  route: Listed,
  params: Params,
  body?: Record<string, unknown>
) {
  // `tab` is constrained by a route matcher: any other value is a 404 before the role check
  const values: Params = { tab: 'files', ...params }
  const url = route.pattern.replace(/:(\w+)/g, (_, name) => String(values[name] ?? 1))
  const request = client
    .request(url, route.method)
    .loginAs(user)
    .header('accept', 'application/json')
  if (route.method !== 'GET') request.withCsrfToken()
  if (body) request.json(body)
  return request.redirects(0)
}

test.group('Route table guard', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('only the listed routes work without signing in', ({ assert }) => {
    const open = listRoutes().filter((r) => !r.middleware.includes('auth'))
    assert.deepEqual(keys(open), [...PUBLIC].sort())
  })

  test('only the listed routes are open to any signed-in user', ({ assert }) => {
    const signedIn = listRoutes().filter(
      (r) => r.middleware.includes('auth') && !r.middleware.includes('role')
    )
    assert.deepEqual(keys(signedIn), [...SIGNED_IN].sort())
  })

  test('a student is refused on every role-restricted route', async ({ client, assert }) => {
    const student = await createUser({ roles: ['student'] })
    const restricted = listRoutes().filter((r) => r.middleware.includes('role'))
    assert.isAbove(restricted.length, 50)

    const allowed: string[] = []
    for (const route of restricted) {
      const response = await call(client, student, route, {})
      if (response.status() !== 403) allowed.push(`${route.key} → ${response.status()}`)
    }
    assert.deepEqual(allowed, [])
  })

  test('a teacher is refused on every route of a course that is not theirs', async ({
    client,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const outsider = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const section = await CourseModule.create({
      courseId: course.id,
      title: 'Section',
      order: 1,
      isPublished: true,
    })
    const content = await CourseContent.create({
      moduleId: section.id,
      title: 'Page',
      contentType: 'page',
      content: '<p>Corps</p>',
      order: 1,
      isPublished: true,
    })
    const params = {
      id: course.id,
      courseId: course.id,
      moduleId: section.id,
      contentId: content.id,
    }
    // These two read their target from the body, not the URL: aim at the owner's course
    const bodies: Record<string, Record<string, unknown>> = {
      'POST /courses/:id/modules': { courseId: course.id, title: 'Intrus' },
      'POST /modules/:moduleId/contents': {
        moduleId: section.id,
        contentType: 'page',
        title: 'Intrus',
      },
    }
    const restricted = listRoutes().filter(
      (r) => r.middleware.includes('role') && !TEACHER_OWN.includes(r.key)
    )

    // Control: the same helper lets the owner write, so a 403 below is a real refusal
    // and not a CSRF rejection
    const update = restricted.find((r) => r.key === 'PUT /contents/:contentId')!
    const control = await call(client, owner, update, params, { title: 'Page' })
    control.assertStatus(200)

    const allowed: string[] = []
    for (const route of restricted) {
      const response = await call(client, outsider, route, params, bodies[route.key])
      // 404 only hides a sub-resource (id 1) the outsider could not reach either
      if (![403, 404].includes(response.status())) {
        allowed.push(`${route.key} → ${response.status()}`)
      }
    }
    assert.deepEqual(allowed, [])
    await content.refresh()
    assert.equal(content.title, 'Page')
    assert.lengthOf(await CourseModule.query().where('course_id', course.id), 1)
    assert.lengthOf(await CourseContent.query().where('module_id', section.id), 1)
  })
})
