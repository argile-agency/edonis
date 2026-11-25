import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { createHash } from 'node:crypto'
import ContentFile from '#models/content_file'
import type Course from '#models/course'
import CourseContent from '#models/course_content'
import CourseModule from '#models/course_module'
import type User from '#models/user'
import {
  assertNotCsrfRejected,
  createCourse,
  createUser,
  uniqueSuffix,
} from '#tests/functional/helpers/factories'

/**
 * Writing a page (06-09): form create/settings, in-place body save, draft access on /learn.
 * Success criterion 6, save half: script, onerror and javascript: never reach the database.
 */

const XSS = (courseId: number, fileId: number) =>
  `<p>x</p><script>alert(1)</script><img src="/courses/${courseId}/images/${fileId}" alt="" onerror="x()">` +
  '<a href="javascript:alert(1)">y</a>'

async function setup() {
  const owner = await createUser({ roles: ['teacher'] })
  const course = await createCourse(owner)
  const section = await CourseModule.create({
    courseId: course.id,
    title: 'Section',
    order: 1,
    isPublished: true,
  })
  return { owner, course, section }
}

async function stagedImage(course: Course) {
  const file = await ContentFile.create({
    storagePath: `ab/${uniqueSuffix()}.webp`,
    size: 4,
    checksum: createHash('sha256').update(uniqueSuffix()).digest('hex'),
  })
  await db.table('course_image_uploads').insert({
    course_id: course.id,
    content_file_id: file.id,
    created_at: DateTime.now().toFormat(db.connection().dialect.dateTimeFormat),
  })
  return file
}

async function pivotIds(contentId: number) {
  const rows = await db
    .from('content_content_files')
    .where('course_content_id', contentId)
    .select('content_file_id')
  return rows.map((r) => Number(r.content_file_id))
}

async function page(section: CourseModule, attrs: Partial<CourseContent> = {}) {
  return CourseContent.create({
    moduleId: section.id,
    contentType: 'page',
    title: 'Page',
    content: '<p>Corps</p>',
    order: 1,
    isPublished: false,
    ...attrs,
  })
}

test.group('Page form | create and store', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('create renders page_form for an editor', async ({ client, route, assert }) => {
    const { owner, course, section } = await setup()
    const response = await client
      .get(route('pages.create', { id: course.id }, { qs: { section: section.id } }))
      .withInertia()
      .loginAs(owner)

    response.assertStatus(200)
    response.assertInertiaComponent('courses/contents/page_form')
    const props = response.inertiaProps
    assert.equal(props.mode, 'create')
    assert.deepEqual(props.course, { id: course.id, title: course.title })
    assert.deepEqual(props.section, { id: section.id, title: 'Section' })
    assert.isNumber(props.imageMaxMb)
  })

  test('create: section of another course 404, non-editor 403', async ({ client, route }) => {
    const { owner, course } = await setup()
    const other = await setup()
    const foreign = await client
      .get(route('pages.create', { id: course.id }, { qs: { section: other.section.id } }))
      .withInertia()
      .loginAs(owner)
    foreign.assertStatus(404)

    const outsider = await createUser({ roles: ['teacher'] })
    const denied = await client
      .get(route('pages.create', { id: course.id }, { qs: { section: other.section.id } }))
      .loginAs(outsider)
    denied.assertStatus(403)
  })

  test('store sanitizes, attaches images and reports removals (SC6)', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course, section } = await setup()
    const image = await stagedImage(course)

    const response = await client
      .post(route('pages.store', { id: course.id }))
      .withCsrfToken()
      .form({
        moduleId: section.id,
        title: 'Ma page',
        content: XSS(course.id, image.id),
        redirectTo: 'learn',
      })
      .loginAs(owner)
      .redirects(0)

    assertNotCsrfRejected(assert, response)
    const created = await CourseContent.query()
      .where('module_id', section.id)
      .where('title', 'Ma page')
      .firstOrFail()
    response.assertStatus(302)
    assert.equal(response.header('location'), `/courses/${course.id}/learn?content=${created.id}`)
    assert.equal(
      response.flashMessage('success'),
      'Page enregistrée. 3 éléments retirés : balise script, attribut onerror, lien javascript:.'
    )
    for (const bad of ['<script', 'onerror', 'javascript:']) {
      assert.notInclude(created.content!, bad)
    }
    assert.include(created.content!, `/courses/${course.id}/images/${image.id}`)
    assert.deepEqual(await pivotIds(created.id), [image.id])
    assert.equal(created.contentType, 'page')
    assert.isFalse(created.isPublished)
    assert.equal(created.completionType, 'manual')
    assert.isFalse(created.showDescription)
  })

  test('redirectTo course goes back to the course page', async ({ client, route, assert }) => {
    const { owner, course, section } = await setup()
    const response = await client
      .post(route('pages.store', { id: course.id }))
      .withCsrfToken()
      .form({ moduleId: section.id, title: 'P', content: '<p>ok</p>', redirectTo: 'course' })
      .loginAs(owner)
      .redirects(0)

    assertNotCsrfRejected(assert, response)
    assert.equal(response.header('location'), `/courses/${course.id}`)
    assert.equal(response.flashMessage('success'), 'Page enregistrée.')
  })

  test('empty body after cleaning and empty title are field errors', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course, section } = await setup()
    const empty = await client
      .post(route('pages.store', { id: course.id }))
      .withCsrfToken()
      .form({
        moduleId: section.id,
        title: 'P',
        content: '<script>x</script>',
        redirectTo: 'course',
      })
      .loginAs(owner)
      .redirects(0)

    assertNotCsrfRejected(assert, empty)
    assert.deepEqual(empty.flashMessage('inputErrorsBag.content'), [
      'Saisissez le contenu de la page.',
    ])
    assert.lengthOf(await CourseContent.query().where('module_id', section.id), 0)

    const untitled = await client
      .post(route('pages.store', { id: course.id }))
      .withCsrfToken()
      .form({ moduleId: section.id, title: '', content: '<p>x</p>', redirectTo: 'course' })
      .loginAs(owner)
      .redirects(0)

    assertNotCsrfRejected(assert, untitled)
    assert.deepEqual(untitled.flashMessage('inputErrorsBag.title'), [
      'Saisissez le nom de la page.',
    ])
  })
})

test.group('Page form | settings', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('settings renders the page fields; other type or course is 404', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course, section } = await setup()
    const p = await page(section, { description: 'Résumé', showDescription: true })

    const response = await client
      .get(route('contents.settings', { id: course.id, contentId: p.id }))
      .withInertia()
      .loginAs(owner)
    response.assertStatus(200)
    response.assertInertiaComponent('courses/contents/page_form')
    const props = response.inertiaProps
    assert.equal(props.mode, 'settings')
    assert.include(props.page, {
      id: p.id,
      title: 'Page',
      description: 'Résumé',
      showDescription: true,
      isPublished: false,
      completionType: 'manual',
      availableFrom: null,
      availableUntil: null,
    })
    assert.isString(props.page.updatedAt)

    const link = await CourseContent.create({
      moduleId: section.id,
      contentType: 'link',
      title: 'L',
      externalUrl: 'https://example.org',
      order: 2,
    })
    const notPage = await client
      .get(route('contents.settings', { id: course.id, contentId: link.id }))
      .withInertia()
      .loginAs(owner)
    notPage.assertStatus(404)

    const other = await setup()
    const wrongCourse = await client
      .get(route('contents.settings', { id: other.course.id, contentId: p.id }))
      .withInertia()
      .loginAs(other.owner)
    wrongCourse.assertStatus(404)
  })

  test('settings update saves, refuses a stale token, never touches content', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course, section } = await setup()
    const p = await page(section)
    const url = route('contents.settings.update', { id: course.id, contentId: p.id })
    const put = (user: User, body: Record<string, unknown>) =>
      client.put(url).withCsrfToken().form(body).loginAs(user).redirects(0)

    const stale = await put(owner, {
      title: 'Nouveau',
      redirectTo: 'course',
      updatedAt: '2000-01-01T00:00:00.000Z',
    })
    assertNotCsrfRejected(assert, stale)
    assert.equal(stale.flashMessage('error'), 'Cet élément a été modifié par un autre enseignant.')
    await p.refresh()
    assert.equal(p.title, 'Page')

    const ok = await put(owner, {
      title: 'Nouveau',
      description: 'Desc',
      showDescription: true,
      isPublished: true,
      completionType: 'view',
      content: '<p>pirate</p>',
      redirectTo: 'learn',
      updatedAt: p.updatedAt!.toISO(),
    })
    assertNotCsrfRejected(assert, ok)
    assert.equal(ok.header('location'), `/courses/${course.id}/learn?content=${p.id}`)
    await p.refresh()
    assert.equal(p.title, 'Nouveau')
    assert.equal(p.description, 'Desc')
    assert.isTrue(p.showDescription)
    assert.isTrue(p.isPublished)
    assert.equal(p.completionType, 'view')
    assert.equal(p.content, '<p>Corps</p>')
  })
})
