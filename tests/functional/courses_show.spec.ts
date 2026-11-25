import { test } from '@japa/runner'
import type { Assert } from '@japa/assert'
import testUtils from '@adonisjs/core/services/test_utils'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import {
  createCourse,
  createUser,
  enrollUser,
  grantPermission,
  uniqueSuffix,
} from '#tests/functional/helpers/factories'

/**
 * CR-03 / EDITPAGE-01: courses.show sends flat `sections` and `contents`.
 * Editors get every row; learners get the AS3 outline (published titles only);
 * nobody gets page bodies, file URLs or external URLs.
 */
async function treeFixture() {
  const owner = await createUser({ roles: ['teacher'] })
  const course = await createCourse(owner)
  const s = uniqueSuffix()
  const unpublished = {
    module: `UNPUB-MODULE-${s}`,
    content: `UNPUB-CONTENT-${s}`,
  }
  const neverSent = {
    body: `PAGE-BODY-${s}`,
    fileUrl: `https://files.test/FILE-URL-${s}.pdf`,
    externalUrl: `https://ext.test/EXT-URL-${s}`,
    description: `DESCRIPTION-${s}`,
  }
  const visible = {
    module: 'Week 1',
    child: `CHILD-MODULE-${s}`,
    intro: 'Intro',
    slides: 'Slides',
    reading: 'Reading',
  }

  const published = await CourseModule.create({
    courseId: course.id,
    title: visible.module,
    description: neverSent.description,
    isPublished: true,
  })
  await CourseModule.create({
    courseId: course.id,
    title: unpublished.module,
    isPublished: false,
  })
  const child = await CourseModule.create({
    courseId: course.id,
    parentId: published.id,
    title: visible.child,
    isPublished: true,
  })
  await CourseContent.create({
    moduleId: published.id,
    contentType: 'page',
    title: visible.intro,
    isPublished: true,
    content: neverSent.body,
  })
  await CourseContent.create({
    moduleId: published.id,
    contentType: 'page',
    title: unpublished.content,
    isPublished: false,
  })
  await CourseContent.create({
    moduleId: child.id,
    contentType: 'file',
    title: visible.slides,
    isPublished: true,
    fileUrl: neverSent.fileUrl,
  })
  await CourseContent.create({
    moduleId: published.id,
    contentType: 'link',
    title: visible.reading,
    isPublished: true,
    externalUrl: neverSent.externalUrl,
  })

  return {
    owner,
    course,
    unpublished: Object.values(unpublished),
    neverSent: [neverSent.body, neverSent.fileUrl, neverSent.externalUrl],
    description: neverSent.description,
    visible: Object.values(visible),
  }
}

type Props = {
  modules?: unknown
  sections: { title: string; description: string | null; availableFrom: string | null }[]
  contents: Record<string, unknown>[]
  trash: { count: number; retentionDays: number } | null
  courseEditing: { courseId: number; canEdit: boolean }
}

/** Never sent to anyone on show: no nested tree, no body/URL keys or values. */
function assertNoBodiesOrUrls(assert: Assert, props: Props, neverSent: string[]) {
  assert.notProperty(props, 'modules')
  for (const c of props.contents) {
    for (const key of ['content', 'fileUrl', 'externalUrl']) assert.notProperty(c, key)
  }
  const serialized = JSON.stringify(props)
  for (const sentinel of neverSent) assert.notInclude(serialized, sentinel)
}

test.group('Courses - show page (CR-03)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('non-enrolled student gets empty sections and contents', async ({
    client,
    route,
    assert,
  }) => {
    const f = await treeFixture()
    const student = await createUser({ roles: ['student'] })

    const response = await client
      .get(route('courses.show', { id: f.course.id }))
      .withInertia()
      .loginAs(student)

    response.assertStatus(200)
    response.assertInertiaComponent('courses/show')
    const props = response.inertiaProps as Props
    assert.deepEqual(props.sections, [])
    assert.deepEqual(props.contents, [])
    assert.isNull(props.trash)
    assertNoBodiesOrUrls(assert, props, [...f.neverSent, ...f.unpublished])
  })

  test('enrolled student gets the published outline only', async ({ client, route, assert }) => {
    const f = await treeFixture()
    const student = await createUser({ roles: ['student'] })
    await enrollUser(f.course, student)

    const response = await client
      .get(route('courses.show', { id: f.course.id }))
      .withInertia()
      .loginAs(student)

    response.assertStatus(200)
    response.assertInertiaComponent('courses/show')
    const props = response.inertiaProps as Props
    assert.isTrue(response.inertiaProps.isEnrolled)
    assert.isNull(props.trash)
    assertNoBodiesOrUrls(assert, props, [...f.neverSent, ...f.unpublished, f.description])
    const titles = [...props.sections, ...props.contents].map((r) => r.title)
    assert.sameMembers(titles, f.visible)
    for (const row of [...props.sections, ...props.contents]) {
      assert.isNull(row.description)
      assert.isNull(row.availableFrom)
    }
  })

  test('a flagged content description reaches learners, an unflagged one does not (D-06)', async ({
    client,
    route,
    assert,
  }) => {
    const f = await treeFixture()
    const module = await CourseModule.create({
      courseId: f.course.id,
      title: 'Flags',
      isPublished: true,
    })
    const s = uniqueSuffix()
    const shown = await CourseContent.create({
      moduleId: module.id,
      contentType: 'page',
      title: 'Shown',
      description: `SHOWN-${s}`,
      showDescription: true,
      isPublished: true,
    })
    const kept = await CourseContent.create({
      moduleId: module.id,
      contentType: 'page',
      title: 'Kept',
      description: `KEPT-${s}`,
      isPublished: true,
    })
    const student = await createUser({ roles: ['student'] })
    await enrollUser(f.course, student)

    const learner = await client
      .get(route('courses.show', { id: f.course.id }))
      .withInertia()
      .loginAs(student)
    const rows = (learner.inertiaProps as Props).contents
    const row = (id: number) => rows.find((r) => r.id === id)!
    assert.equal(row(shown.id).description, `SHOWN-${s}`)
    assert.isNull(row(shown.id).availableFrom)
    assert.isNull(row(kept.id).description)
    assert.notInclude(JSON.stringify(learner.inertiaProps), `KEPT-${s}`)

    const editor = await client
      .get(route('courses.show', { id: f.course.id }))
      .withInertia()
      .loginAs(f.owner)
    const all = (editor.inertiaProps as Props).contents
    const edited = (id: number) => all.find((r) => r.id === id)!
    assert.equal(edited(kept.id).description, `KEPT-${s}`)
    assert.isFalse(edited(kept.id).showDescription)
    assert.isTrue(edited(shown.id).showDescription)
  })

  test('owner, edit co-instructor and admin get the full flat tree', async ({
    client,
    route,
    assert,
  }) => {
    const f = await treeFixture()
    const editor = await createUser({ roles: ['teacher'] })
    await grantPermission(f.course, editor, 'edit')
    const admin = await createUser({ roles: ['admin'] })

    for (const user of [f.owner, editor, admin]) {
      const response = await client
        .get(route('courses.show', { id: f.course.id }))
        .withInertia()
        .loginAs(user)

      response.assertStatus(200)
      const props = response.inertiaProps as Props
      assertNoBodiesOrUrls(assert, props, f.neverSent)
      const titles = [...props.sections, ...props.contents].map((r) => r.title)
      assert.sameMembers(titles, [...f.visible, ...f.unpublished])
      assert.isNull(props.trash)
      assert.isTrue(props.courseEditing.canEdit)
    }
  })

  test('owner gets the trash prop with the edit-mode flag', async ({ client, route, assert }) => {
    const f = await treeFixture()

    const response = await client
      .get(route('courses.show', { id: f.course.id }))
      .withSession({ editMode: { userId: f.owner.id } })
      .withInertia()
      .loginAs(f.owner)

    response.assertStatus(200)
    const props = response.inertiaProps as Props
    assert.deepEqual(props.trash, { count: 0, retentionDays: 30 })
  })

  test('a flag bound to another user does not unlock the trash prop', async ({
    client,
    route,
    assert,
  }) => {
    const f = await treeFixture()

    const response = await client
      .get(route('courses.show', { id: f.course.id }))
      .withSession({ editMode: { userId: f.owner.id + 1000 } })
      .withInertia()
      .loginAs(f.owner)

    response.assertStatus(200)
    assert.isNull((response.inertiaProps as Props).trash)
  })

  test('non-staff edit co-instructor gets no trash and cannot toggle, even with the flag', async ({
    client,
    route,
    assert,
  }) => {
    const f = await treeFixture()
    const editor = await createUser({ roles: ['student'] })
    await grantPermission(f.course, editor, 'edit')

    const response = await client
      .get(route('courses.show', { id: f.course.id }))
      .withSession({ editMode: { userId: editor.id } })
      .withInertia()
      .loginAs(editor)

    response.assertStatus(200)
    const props = response.inertiaProps as Props
    assert.isNull(props.trash)
    assert.isFalse(props.courseEditing.canEdit)
    // Still an editor: full tree
    assert.includeMembers(
      props.sections.map((s) => s.title),
      f.unpublished.slice(0, 1)
    )
  })
})

test.group('Courses - show page visibility (CR-03)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('public draft course gives the 403 page to an unrelated student', async ({
    client,
    route,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner, { status: 'draft' })
    const student = await createUser({ roles: ['student'] })

    const response = await client
      .get(route('courses.show', { id: course.id }))
      .withInertia()
      .loginAs(student)

    response.assertStatus(403)
    response.assertInertiaComponent('errors/forbidden')
  })

  test('owner still opens the public draft course', async ({ client, route }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner, { status: 'draft' })

    const response = await client
      .get(route('courses.show', { id: course.id }))
      .withInertia()
      .loginAs(owner)

    response.assertStatus(200)
    response.assertInertiaComponent('courses/show')
  })
})
