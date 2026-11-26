import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import type { ApiClient } from '@japa/api-client'
import type User from '#models/user'
import { createCourse, createUser, grantPermission } from '#tests/functional/helpers/factories'

/**
 * The dashboard « Évaluations » cards read `canViewEvaluations`, computed from
 * `CoursePolicy.viewEvaluations`, so a card never leads to a 403 (D-03, D-04).
 */
async function canViewEvaluations(client: ApiClient, user: User): Promise<boolean> {
  const response = await client.get('/dashboard').withInertia().loginAs(user)
  response.assertStatus(200)
  return (response.inertiaProps as Record<string, unknown>).canViewEvaluations as boolean
}

test.group('Dashboard - evaluations card', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('teacher with no course and no permission cannot view evaluations', async ({
    client,
    assert,
  }) => {
    const teacher = await createUser({ roles: ['teacher'] })
    assert.isFalse(await canViewEvaluations(client, teacher))
  })

  test('teacher owning a course can view evaluations', async ({ client, assert }) => {
    const teacher = await createUser({ roles: ['teacher'] })
    await createCourse(teacher)
    assert.isTrue(await canViewEvaluations(client, teacher))
  })

  test('teacher with only a view permission cannot view evaluations', async ({
    client,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const teacher = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    await grantPermission(course, teacher, 'view')
    assert.isFalse(await canViewEvaluations(client, teacher))
  })

  test('manager with no course and no permission cannot view evaluations', async ({
    client,
    assert,
  }) => {
    const manager = await createUser({ roles: ['manager'] })
    assert.isFalse(await canViewEvaluations(client, manager))
  })

  test('manager owning a course can view evaluations', async ({ client, assert }) => {
    const manager = await createUser({ roles: ['manager'] })
    await createCourse(manager)
    assert.isTrue(await canViewEvaluations(client, manager))
  })

  test('student cannot view evaluations', async ({ client, assert }) => {
    const student = await createUser({ roles: ['student'] })
    assert.isFalse(await canViewEvaluations(client, student))
  })
})
