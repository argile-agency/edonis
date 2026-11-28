import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import CourseGroup from '#models/course_group'
import CourseGrouping from '#models/course_grouping'
import CourseGroupMember from '#models/course_group_member'
import {
  assertNotCsrfRejected,
  createCourse,
  createGroup,
  createUser,
} from '#tests/functional/helpers/factories'

/**
 * Enrolment methods and groups pages for a course manager: both open, and the delete buttons
 * of the groups page reach a real endpoint (they called missing routes until 2026-11-28).
 */
test.group('Course groups management', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('the owner opens the enrolment methods and groups pages', async ({ client, route }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)

    const methods = await client
      .get(route('courses.enrollment-methods.index', { id: course.id }))
      .withInertia()
      .loginAs(owner)
    methods.assertStatus(200)
    methods.assertInertiaComponent('courses/enrollment/methods')

    const groups = await client
      .get(route('courses.groups.index', { id: course.id }))
      .withInertia()
      .loginAs(owner)
    groups.assertStatus(200)
    groups.assertInertiaComponent('courses/enrollment/groups')
  })

  test('deleting a grouping keeps its groups, without a grouping', async ({
    client,
    route,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const grouping = await CourseGrouping.create({ courseId: course.id, name: 'Ateliers' })
    const kept = await createGroup(course)
    await kept.merge({ groupingId: grouping.id }).save()

    const response = await client
      .delete(route('courses.groupings.delete', { id: course.id, groupingId: grouping.id }))
      .withCsrfToken()
      .loginAs(owner)
      .redirects(0)

    assertNotCsrfRejected(assert, response)
    response.assertStatus(302)
    assert.isNull(await CourseGrouping.find(grouping.id))
    await kept.refresh()
    assert.isNull(kept.groupingId)
  })

  test('deleting a group removes its memberships', async ({ client, route, assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const student = await createUser({ roles: ['student'] })
    const course = await createCourse(owner)
    const doomed = await createGroup(course)
    await CourseGroupMember.create({ groupId: doomed.id, userId: student.id })

    const response = await client
      .delete(route('courses.groups.delete', { id: course.id, groupId: doomed.id }))
      .withCsrfToken()
      .loginAs(owner)
      .redirects(0)

    assertNotCsrfRejected(assert, response)
    response.assertStatus(302)
    assert.isNull(await CourseGroup.find(doomed.id))
    assert.lengthOf(await CourseGroupMember.query().where('group_id', doomed.id), 0)
  })

  test("a group of another course cannot be deleted through one's own course", async ({
    client,
    route,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const other = await createCourse(await createUser({ roles: ['teacher'] }))
    const foreign = await createGroup(other)

    const response = await client
      .delete(route('courses.groups.delete', { id: course.id, groupId: foreign.id }))
      .withCsrfToken()
      .loginAs(owner)
      .redirects(0)

    response.assertStatus(404)
    assert.isNotNull(await CourseGroup.find(foreign.id))
  })
})
