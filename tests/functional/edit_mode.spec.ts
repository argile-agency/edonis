import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import type { ApiClient, ApiRequest } from '@japa/api-client'
import type User from '#models/user'
import CourseContent from '#models/course_content'
import CourseModule from '#models/course_module'
import {
  assertNotCsrfRejected,
  createCourse,
  createUser,
  enrollUser,
  grantPermission,
} from '#tests/functional/helpers/factories'

const REFUSAL = 'Vous ne pouvez pas modifier ce cours. Contactez son responsable.'

async function fixture() {
  const owner = await createUser({ roles: ['teacher'] })
  const course = await createCourse(owner)
  const outsider = await createUser({ roles: ['teacher'] })
  const student = await createUser({ roles: ['student'] })
  await enrollUser(course, student)
  const admin = await createUser({ roles: ['admin'] })
  return { owner, course, outsider, student, admin }
}

function toggle(
  client: ApiClient,
  body: Record<string, unknown>,
  opts: { as?: User; session?: Parameters<ApiRequest['withSession']>[0] } = {}
) {
  let req = client.post('/edit-mode').withCsrfToken()
  if (opts.session) req = req.withSession(opts.session)
  if (opts.as) req = req.loginAs(opts.as)
  return req.json(body).redirects(0)
}

test.group('edit mode | endpoint', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('owner turning it on lands on the course page with a user-bound flag', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course } = await fixture()
    const response = await toggle(
      client,
      { enabled: true, courseId: course.id, from: 'show' },
      { as: owner }
    )

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(response.header('location'), route('courses.show', { id: course.id }))
    response.assertSession('editMode', { userId: owner.id })
  })

  test('turning it on from learn lands on the course page', async ({ client, route, assert }) => {
    const { owner, course } = await fixture()
    const response = await toggle(
      client,
      { enabled: true, courseId: course.id, from: 'learn' },
      { as: owner }
    )

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(response.header('location'), route('courses.show', { id: course.id }))
    response.assertSession('editMode', { userId: owner.id })
  })

  test('turning it off forgets the flag', async ({ client, route, assert }) => {
    const { owner, course } = await fixture()
    const response = await toggle(
      client,
      { enabled: false, courseId: course.id, from: 'show' },
      { as: owner, session: { editMode: { userId: owner.id } } }
    )

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(response.header('location'), route('courses.show', { id: course.id }))
    response.assertSessionMissing('editMode')
  })

  test('turning it off from show or learn stays on the same page', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course } = await fixture()
    const fromShow = await toggle(
      client,
      { enabled: false, courseId: course.id, from: 'show' },
      { as: owner }
    )
    assertNotCsrfRejected(assert, fromShow)
    assert.equal(fromShow.header('location'), route('courses.show', { id: course.id }))

    const fromLearn = await toggle(
      client,
      { enabled: false, courseId: course.id, from: 'learn' },
      { as: owner }
    )
    assertNotCsrfRejected(assert, fromLearn)
    assert.equal(fromLearn.header('location'), route('courses.learn', { id: course.id }))
  })

  test('a teacher granted edit can turn it on and lands on the course page', async ({
    client,
    route,
    assert,
  }) => {
    const { course, outsider } = await fixture()
    await grantPermission(course, outsider, 'edit')
    const response = await toggle(
      client,
      { enabled: true, courseId: course.id, from: 'learn' },
      { as: outsider }
    )

    assertNotCsrfRejected(assert, response)
    assert.equal(response.header('location'), route('courses.show', { id: course.id }))
    response.assertSession('editMode', { userId: outsider.id })
  })

  test('an admin can turn it on for any course and lands on the course page', async ({
    client,
    route,
    assert,
  }) => {
    const { course, admin } = await fixture()
    const response = await toggle(
      client,
      { enabled: true, courseId: course.id, from: 'show' },
      { as: admin }
    )

    assertNotCsrfRejected(assert, response)
    assert.equal(response.header('location'), route('courses.show', { id: course.id }))
    response.assertSession('editMode', { userId: admin.id })
  })

  test('a teacher without permission is refused with a French flash', async ({
    client,
    route,
    assert,
  }) => {
    const { course, outsider } = await fixture()
    const response = await toggle(
      client,
      { enabled: true, courseId: course.id, from: 'show' },
      { as: outsider }
    )

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(response.header('location'), route('courses.show', { id: course.id }))
    assert.equal(response.flashMessage('error'), REFUSAL)
    response.assertSessionMissing('editMode')
  })

  test('a refusal from learn goes back to the player', async ({ client, route, assert }) => {
    const { course, outsider } = await fixture()
    const response = await toggle(
      client,
      { enabled: true, courseId: course.id, from: 'learn' },
      { as: outsider }
    )

    assertNotCsrfRejected(assert, response)
    assert.equal(response.header('location'), route('courses.learn', { id: course.id }))
    assert.equal(response.flashMessage('error'), REFUSAL)
  })

  test('a student gets 403 and a visitor goes to login', async ({ client, assert }) => {
    const { course, student } = await fixture()
    const body = { enabled: true, courseId: course.id, from: 'show' }

    const asStudent = await toggle(client, body, { as: student })
    asStudent.assertStatus(403)
    asStudent.assertSessionMissing('editMode')

    const asVisitor = await toggle(client, body)
    asVisitor.assertStatus(302)
    assert.equal(asVisitor.header('location'), '/login')
  })

  test('invalid bodies are rejected without touching the session', async ({ client, assert }) => {
    const { owner, course } = await fixture()
    const bodies: Record<string, unknown>[] = [
      { enabled: true, courseId: course.id, from: 'evil' },
      { enabled: true, courseId: course.id, from: 'https://evil.test' },
      { enabled: true, courseId: -1, from: 'show' },
      { enabled: 'x', courseId: course.id, from: 'show' },
      { courseId: course.id, from: 'show' },
      { enabled: true, from: 'show' },
      { enabled: true, courseId: course.id },
      { enabled: true, courseId: course.id, from: 'builder' },
    ]

    for (const body of bodies) {
      const response = await toggle(client, body, { as: owner })
      assert.isFalse(response.status() >= 200 && response.status() < 300, JSON.stringify(body))
      assert.notEqual(response.header('location'), 'https://evil.test')
      assert.notInclude(String(response.header('location') ?? ''), 'evil')
      response.assertSessionMissing('editMode')
    }
  })

  test('an unknown course is a 404', async ({ client }) => {
    const { owner } = await fixture()
    const response = await toggle(
      client,
      { enabled: true, courseId: 999_999_999, from: 'show' },
      { as: owner }
    )

    response.assertStatus(404)
    response.assertSessionMissing('editMode')
  })

  test('a POST without CSRF token is rejected', async ({ client }) => {
    const { owner, course } = await fixture()
    const response = await client
      .post('/edit-mode')
      .json({ enabled: true, courseId: course.id, from: 'show' })
      .loginAs(owner)
      .redirects(0)

    response.assertSessionMissing('editMode')
  })
})

async function content(courseId: number, contentType: 'page' | 'video' = 'page') {
  const section = await CourseModule.create({
    courseId,
    title: 'Section',
    order: 1,
    isPublished: true,
  })
  return CourseContent.create({
    moduleId: section.id,
    contentType,
    title: 'Contenu',
    content: '<p>Corps</p>',
    order: 1,
    isPublished: true,
  })
}

test.group('edit mode | stay on /learn with a page (Phase 6)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('on from learn with a page of the course stays on that page', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course } = await fixture()
    const page = await content(course.id)
    const response = await toggle(
      client,
      { enabled: true, courseId: course.id, from: 'learn', contentId: page.id },
      { as: owner }
    )

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(
      response.header('location'),
      route('courses.learn', { id: course.id }, { qs: { content: page.id } })
    )
    response.assertSession('editMode', { userId: owner.id })
  })

  test('off from learn with a page stays on that page', async ({ client, route, assert }) => {
    const { owner, course } = await fixture()
    const page = await content(course.id)
    const response = await toggle(
      client,
      { enabled: false, courseId: course.id, from: 'learn', contentId: page.id },
      { as: owner, session: { editMode: { userId: owner.id } } }
    )

    assertNotCsrfRejected(assert, response)
    assert.equal(
      response.header('location'),
      route('courses.learn', { id: course.id }, { qs: { content: page.id } })
    )
    response.assertSessionMissing('editMode')
  })

  test('a non-page content, a page of another course or no content lands on the course page', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course } = await fixture()
    const video = await content(course.id, 'video')
    const other = await createCourse(owner)
    const foreign = await content(other.id)

    for (const contentId of [video.id, foreign.id, undefined]) {
      const response = await toggle(
        client,
        { enabled: true, courseId: course.id, from: 'learn', contentId },
        { as: owner }
      )
      assertNotCsrfRejected(assert, response)
      assert.equal(
        response.header('location'),
        route('courses.show', { id: course.id }),
        String(contentId)
      )
    }
  })

  test('contentId from show is ignored', async ({ client, route, assert }) => {
    const { owner, course } = await fixture()
    const page = await content(course.id)
    const response = await toggle(
      client,
      { enabled: true, courseId: course.id, from: 'show', contentId: page.id },
      { as: owner }
    )
    assert.equal(response.header('location'), route('courses.show', { id: course.id }))
  })

  test('an invalid contentId is rejected without touching the session', async ({
    client,
    assert,
  }) => {
    const { owner, course } = await fixture()
    for (const contentId of [0, 'x', 1.5, -3]) {
      const response = await toggle(
        client,
        { enabled: true, courseId: course.id, from: 'learn', contentId },
        { as: owner }
      )
      assert.isFalse(response.status() >= 200 && response.status() < 300, String(contentId))
      assert.notInclude(String(response.header('location') ?? ''), 'content=')
      response.assertSessionMissing('editMode')
    }
  })
})

test.group('edit mode | props and session', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  function showAs(client: ApiClient, path: string, user: User, editMode?: unknown) {
    let req = client.get(path).withInertia()
    if (editMode !== undefined) {
      req = req.withSession({ editMode } as Parameters<ApiRequest['withSession']>[0])
    }
    return req.loginAs(user).redirects(0)
  }

  test('the course page never redirects and shares editMode and courseEditing (D-19)', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course } = await fixture()
    const response = await showAs(client, route('courses.show', { id: course.id }), owner, {
      userId: owner.id,
    })

    response.assertStatus(200)
    response.assertInertiaComponent('courses/show')
    assert.isTrue(response.inertiaProps.editMode)
    assert.deepEqual(response.inertiaProps.courseEditing, { courseId: course.id, canEdit: true })
  })

  test('editMode is false without a flag, for another user, or for a malformed flag', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course, outsider } = await fixture()
    const url = route('courses.show', { id: course.id })

    for (const flag of [
      undefined,
      { userId: outsider.id },
      true,
      {},
      { userId: String(owner.id) },
    ]) {
      const response = await showAs(client, url, owner, flag)
      response.assertStatus(200)
      assert.isFalse(response.inertiaProps.editMode, JSON.stringify(flag))
    }
  })

  test('an enrolled student gets canEdit false on show and learn', async ({
    client,
    route,
    assert,
  }) => {
    const { course, student } = await fixture()

    const show = await showAs(client, route('courses.show', { id: course.id }), student)
    show.assertStatus(200)
    assert.deepEqual(show.inertiaProps.courseEditing, { courseId: course.id, canEdit: false })

    const learn = await showAs(client, route('courses.learn', { id: course.id }), student)
    learn.assertStatus(200)
    assert.deepEqual(learn.inertiaProps.courseEditing, { courseId: course.id, canEdit: false })
  })

  test('a student granted edit gets canEdit false, since POST /edit-mode is staff-only', async ({
    client,
    route,
    assert,
  }) => {
    const { course, student } = await fixture()
    await grantPermission(course, student, 'edit')

    const show = await showAs(client, route('courses.show', { id: course.id }), student)
    show.assertStatus(200)
    assert.isTrue(show.inertiaProps.permissions.canEdit)
    assert.deepEqual(show.inertiaProps.courseEditing, { courseId: course.id, canEdit: false })

    const learn = await showAs(client, route('courses.learn', { id: course.id }), student)
    assert.deepEqual(learn.inertiaProps.courseEditing, { courseId: course.id, canEdit: false })
  })

  test('the owner gets canEdit true on learn; /builder sends them to the course page with the flag on', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course } = await fixture()

    const learn = await showAs(client, route('courses.learn', { id: course.id }), owner, {
      userId: owner.id,
    })
    learn.assertStatus(200)
    learn.assertInertiaComponent('courses/learn')
    assert.deepEqual(learn.inertiaProps.courseEditing, { courseId: course.id, canEdit: true })

    const builder = await client
      .get(route('courses.builder', { id: course.id }))
      .loginAs(owner)
      .redirects(0)
    builder.assertStatus(302)
    assert.equal(builder.header('location'), route('courses.show', { id: course.id }))
    builder.assertSession('editMode', { userId: owner.id })
  })

  test('other pages carry editMode but no courseEditing', async ({ client, route, assert }) => {
    const { owner } = await fixture()
    const response = await showAs(client, route('dashboard'), owner, { userId: owner.id })

    response.assertStatus(200)
    assert.isTrue(response.inertiaProps.editMode)
    assert.notProperty(response.inertiaProps, 'courseEditing')
  })

  test('logout forgets the flag', async ({ client, route, assert }) => {
    const { owner } = await fixture()
    const response = await client
      .post(route('logout'))
      .withCsrfToken()
      .withSession({ editMode: { userId: owner.id } })
      .loginAs(owner)
      .redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    response.assertSessionMissing('editMode')
  })
})
