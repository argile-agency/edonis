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
import type { ApiClient } from '@japa/api-client'
import {
  assertNotCsrfRejected,
  createCourse,
  createUser,
  enrollUser,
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

function putJson(client: ApiClient, contentId: number, user: User, body: Record<string, unknown>) {
  return client
    .put(`/contents/${contentId}`)
    .withCsrfToken()
    .header('accept', 'application/json')
    .json(body)
    .loginAs(user)
}

test.group('Page body | in-place save (PUT /contents/:id)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('JSON save sanitizes and returns item, html and removed (SC6)', async ({
    client,
    assert,
  }) => {
    const { owner, section } = await setup()
    const p = await page(section)

    const response = await putJson(client, p.id, owner, {
      content: '<p>a</p><script>x</script><img src=x onerror=y><a href="javascript:z">l</a>',
      updatedAt: p.updatedAt!.toISO(),
    })

    response.assertStatus(200)
    const body = response.body()
    assert.equal(body.item.id, p.id)
    assert.isString(body.item.updatedAt)
    for (const label of ['balise script', 'attribut onerror', 'lien javascript:']) {
      assert.include(body.removed, label)
    }
    await p.refresh()
    assert.equal(p.content, body.html)
    for (const bad of ['<script', 'onerror', 'javascript:']) assert.notInclude(p.content!, bad)
  })

  test('images attach on save and detach on the next one', async ({ client, assert }) => {
    const { owner, course, section } = await setup()
    const p = await page(section)
    const image = await stagedImage(course)

    const first = await putJson(client, p.id, owner, {
      content: `<p>a</p><img src="/courses/${course.id}/images/${image.id}" alt="">`,
    })
    first.assertStatus(200)
    assert.deepEqual(first.body().removed, [])
    assert.deepEqual(await pivotIds(p.id), [image.id])

    await db.from('course_image_uploads').where('content_file_id', image.id).delete()
    const second = await putJson(client, p.id, owner, { content: '<p>a</p>' })
    second.assertStatus(200)
    assert.deepEqual(await pivotIds(p.id), [])
    const staged = await db
      .from('course_image_uploads')
      .where('course_id', course.id)
      .where('content_file_id', image.id)
    assert.lengthOf(staged, 1)
  })

  test('empty after cleaning is 422 code empty', async ({ client, assert }) => {
    const { owner, section } = await setup()
    const p = await page(section)
    const response = await putJson(client, p.id, owner, { content: '<script>x</script><p> </p>' })
    response.assertStatus(422)
    assert.deepEqual(response.body(), {
      code: 'empty',
      message: 'Saisissez le contenu de la page.',
    })
    await p.refresh()
    assert.equal(p.content, '<p>Corps</p>')
  })

  test('a body left empty once a refused image is stripped is 422 code empty', async ({
    client,
    assert,
  }) => {
    const { owner, course, section } = await setup()
    const p = await page(section)
    const response = await putJson(client, p.id, owner, {
      content: `<img src="/courses/${course.id}/images/999999999" alt="">`,
    })
    response.assertStatus(422)
    assert.equal(response.body().code, 'empty')
    await p.refresh()
    assert.equal(p.content, '<p>Corps</p>')
  })

  test('stale token is 409 with the save-profile html of the stored page', async ({
    client,
    assert,
  }) => {
    const { owner, section } = await setup()
    const p = await page(section, {
      content: '<p onclick="x()">Corps</p><pre><code>c</code></pre>',
    })
    const response = await putJson(client, p.id, owner, {
      content: '<p>b</p>',
      updatedAt: '2000-01-01T00:00:00.000Z',
    })
    response.assertStatus(409)
    const body = response.body()
    assert.equal(body.code, 'E_CONFLICT')
    assert.equal(body.item.id, p.id)
    assert.equal(body.html, '<p>Corps</p><pre><code>c</code></pre>')
  })

  test('content above 1 MB and description above 20 000 characters are 422', async ({ client }) => {
    const { owner, section } = await setup()
    const p = await page(section)
    const big = await putJson(client, p.id, owner, { content: `<p>${'a'.repeat(1_000_000)}</p>` })
    big.assertStatus(422)
    const longDesc = await putJson(client, p.id, owner, { description: 'd'.repeat(20_001) })
    longDesc.assertStatus(422)
  })

  test('a non-page content is sanitized too, on update and on create', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, section } = await setup()
    const link = await CourseContent.create({
      moduleId: section.id,
      contentType: 'link',
      title: 'L',
      externalUrl: 'https://example.org',
      order: 2,
    })
    const updated = await putJson(client, link.id, owner, {
      content: '<p>t</p><script>x</script>',
    })
    updated.assertStatus(200)
    await link.refresh()
    assert.equal(link.content, '<p>t</p>')

    const created = await client
      .post(route('modules.contents.create', { moduleId: section.id }))
      .withCsrfToken()
      .form({
        moduleId: section.id,
        contentType: 'page',
        title: 'API page',
        content: '<p>ok</p><img src="x" onerror="y()"><a href="javascript:z">l</a>',
      })
      .loginAs(owner)
      .redirects(0)
    assertNotCsrfRejected(assert, created)
    const row = await CourseContent.query().where('title', 'API page').firstOrFail()
    for (const bad of ['onerror', 'javascript:', '<img']) assert.notInclude(row.content!, bad)
    assert.include(row.content!, '<p>ok</p>')
  })
})

test.group('Page body | drafts and editor props on /learn', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  const RICH =
    '<p>Corps</p><pre><code>c</code></pre><table><tbody><tr><td>t</td></tr></tbody></table>' +
    '<p><img src="/courses/COURSE/images/1" alt=""></p>'

  test('editor opens a draft and gets pageSource in edit mode; learner 404', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course, section } = await setup()
    const draft = await page(section, { content: RICH.replace('COURSE', String(course.id)) })
    const url = route('courses.learn', { id: course.id }, { qs: { content: draft.id } })

    const plain = await client.get(url).withInertia().loginAs(owner)
    plain.assertStatus(200)
    assert.isFalse(plain.inertiaProps.currentContent.isPublished)
    assert.notProperty(plain.inertiaProps, 'pageSource')

    const editing = await client
      .get(url)
      .withInertia()
      .withSession({ editMode: { userId: owner.id } })
      .loginAs(owner)
    editing.assertStatus(200)
    const props = editing.inertiaProps
    assert.isNumber(props.imageMaxMb)
    assert.include(props.pageSource, '<table>')
    for (const renderOnly of ['tabindex', 'ed-table', 'loading']) {
      assert.include(props.currentContent.content, renderOnly)
      assert.notInclude(props.pageSource, renderOnly)
    }

    const student = await createUser({ roles: ['student'] })
    await enrollUser(course, student)
    const denied = await client.get(url).withInertia().loginAs(student)
    denied.assertStatus(404)
  })

  test('a learner on a published page gets neither pageSource nor imageMaxMb', async ({
    client,
    route,
    assert,
  }) => {
    const { course, section } = await setup()
    const published = await page(section, { isPublished: true })
    const student = await createUser({ roles: ['student'] })
    await enrollUser(course, student)

    const response = await client
      .get(route('courses.learn', { id: course.id }, { qs: { content: published.id } }))
      .withInertia()
      .withSession({ editMode: { userId: student.id } })
      .loginAs(student)
    response.assertStatus(200)
    assert.notProperty(response.inertiaProps, 'pageSource')
    assert.notProperty(response.inertiaProps, 'imageMaxMb')
  })
})
