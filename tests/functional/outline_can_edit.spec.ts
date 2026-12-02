import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import type { ApiClient } from '@japa/api-client'
import type User from '#models/user'
import type Course from '#models/course'
import { createCourse, createUser, enrollUser } from '#tests/functional/helpers/factories'

/**
 * The outline empty state offers « Ajouter du contenu » only when `canEdit`
 * is true; the flag comes from `CoursePolicy.edit` on the server.
 */
async function canEdit(client: ApiClient, course: Course, user: User): Promise<boolean> {
  const response = await client.get(`/courses/${course.id}/outline`).withInertia().loginAs(user)
  response.assertStatus(200)
  response.assertInertiaComponent('courses/outline')
  return (response.inertiaProps as Record<string, unknown>).canEdit as boolean
}

test.group('Course outline - canEdit', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('the course teacher can edit', async ({ client, assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    assert.isTrue(await canEdit(client, course, owner))
  })

  test('an admin can edit', async ({ client, assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const admin = await createUser({ roles: ['admin'] })
    assert.isTrue(await canEdit(client, course, admin))
  })

  test('an enrolled student cannot edit', async ({ client, assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const student = await createUser({ roles: ['student'] })
    await enrollUser(course, student)
    assert.isFalse(await canEdit(client, course, student))
  })
})
