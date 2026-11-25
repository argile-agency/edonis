import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import CourseContent from '#models/course_content'
import CourseModule from '#models/course_module'
import {
  assertNotCsrfRejected,
  createCourse,
  createUser,
} from '#tests/functional/helpers/factories'

/**
 * Rich page description (06-14, D-02/D-06, Pitfall 7): every write path stores it through the
 * description profile, and the outline and /learn header get the render profile.
 */

const DIRTY = (courseId: number) =>
  `<p>a</p><script>x</script><img src="/courses/${courseId}/images/1"><table><tr><td>t</td></tr></table>`

function assertClean(assert: any, html: string | null) {
  assert.isString(html)
  assert.include(html, '<p>a</p>')
  assert.include(html, 't')
  for (const bad of ['<script', '<img', '<table', '<td', '<iframe', 'onclick', 'javascript:']) {
    assert.notInclude(html, bad)
  }
}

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

test.group('Page description | write paths', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('page form store and settings use the description profile', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course, section } = await setup()

    const stored = await client
      .post(route('pages.store', { id: course.id }))
      .withCsrfToken()
      .form({
        moduleId: section.id,
        title: 'Desc page',
        description: DIRTY(course.id),
        content: '<p>Corps</p>',
        redirectTo: 'course',
      })
      .loginAs(owner)
      .redirects(0)
    assertNotCsrfRejected(assert, stored)
    const page = await CourseContent.query().where('title', 'Desc page').firstOrFail()
    assertClean(assert, page.description)

    const updated = await client
      .put(route('contents.settings.update', { id: course.id, contentId: page.id }))
      .withCsrfToken()
      .form({
        title: 'Desc page',
        description: `<p>a</p><a href="javascript:x">t</a><iframe src="https://evil.test"></iframe>`,
        redirectTo: 'course',
        updatedAt: page.updatedAt!.toISO(),
      })
      .loginAs(owner)
      .redirects(0)
    assertNotCsrfRejected(assert, updated)
    await page.refresh()
    assertClean(assert, page.description)

    const kept = page.description
    await client
      .put(route('contents.settings.update', { id: course.id, contentId: page.id }))
      .withCsrfToken()
      .form({ title: 'Desc page', redirectTo: 'course', updatedAt: page.updatedAt!.toISO() })
      .loginAs(owner)
      .redirects(0)
    await page.refresh()
    assert.equal(page.description, kept)

    const emptied = await client
      .put(route('contents.settings.update', { id: course.id, contentId: page.id }))
      .withCsrfToken()
      .form({
        title: 'Desc page',
        description: '<p></p><script>x</script>',
        redirectTo: 'course',
        updatedAt: page.updatedAt!.toISO(),
      })
      .loginAs(owner)
      .redirects(0)
    assertNotCsrfRejected(assert, emptied)
    await page.refresh()
    assert.isNull(page.description)
  })

  test('createContent and JSON updateContent clean a page description, not others', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course, section } = await setup()

    const created = await client
      .post(route('modules.contents.create', { moduleId: section.id }))
      .withCsrfToken()
      .form({
        moduleId: section.id,
        contentType: 'page',
        title: 'API page',
        description: DIRTY(course.id),
        content: '<p>ok</p>',
      })
      .loginAs(owner)
      .redirects(0)
    assertNotCsrfRejected(assert, created)
    const page = await CourseContent.query().where('title', 'API page').firstOrFail()
    assertClean(assert, page.description)

    const response = await client
      .put(`/contents/${page.id}`)
      .withCsrfToken()
      .header('accept', 'application/json')
      .json({ description: '<strong onclick="x()">b</strong>' })
      .loginAs(owner)
    response.assertStatus(200)
    await page.refresh()
    assert.include(page.description!, '<strong>b</strong>')
    assert.notInclude(page.description!, 'onclick')

    // A body save or a panel patch never sends description: it must stay as stored
    for (const body of [{ content: '<p>x</p>' }, { isPublished: true }]) {
      const other = await client
        .put(`/contents/${page.id}`)
        .withCsrfToken()
        .header('accept', 'application/json')
        .json(body)
        .loginAs(owner)
      other.assertStatus(200)
      await page.refresh()
      assert.equal(page.description, '<strong>b</strong>')
    }

    // Other types keep their plain-text description untouched
    const link = await CourseContent.create({
      moduleId: section.id,
      contentType: 'link',
      title: 'L',
      externalUrl: 'https://example.org',
      order: 2,
    })
    const plain = await client
      .put(`/contents/${link.id}`)
      .withCsrfToken()
      .header('accept', 'application/json')
      .json({ description: 'a < b\nc' })
      .loginAs(owner)
    plain.assertStatus(200)
    await link.refresh()
    assert.equal(link.description, 'a < b\nc')
  })
})

test.group('Page description | render', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('outline and /learn get render-profile HTML for pages only', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course, section } = await setup()
    // Rows written before 06-14 (or straight to the database) are cleaned at render too
    const page = await CourseContent.create({
      moduleId: section.id,
      contentType: 'page',
      title: 'P',
      content: '<p>Corps</p>',
      description: '<p>a<script>x</script></p><img src="x" onerror="y()">',
      showDescription: true,
      isPublished: true,
      order: 1,
    })
    const legacy = await CourseContent.create({
      moduleId: section.id,
      contentType: 'page',
      title: 'Legacy',
      content: '<p>Corps</p>',
      description: 'Ligne 1\nLigne 2',
      showDescription: true,
      isPublished: true,
      order: 2,
    })
    const link = await CourseContent.create({
      moduleId: section.id,
      contentType: 'link',
      title: 'L',
      externalUrl: 'https://example.org',
      description: '<b>raw</b>',
      showDescription: true,
      isPublished: true,
      order: 3,
    })

    const show = await client
      .get(route('courses.show', { id: course.id }))
      .withInertia()
      .loginAs(owner)
    show.assertStatus(200)
    const rows = (show.inertiaProps as { contents: { id: number; description: string }[] }).contents
    const row = (id: number) => rows.find((r) => r.id === id)!
    assert.equal(row(page.id).description, '<p>a</p>')
    assert.equal(row(legacy.id).description, 'Ligne 1\nLigne 2')
    assert.equal(row(link.id).description, '<b>raw</b>')

    const learn = await client
      .get(route('courses.learn', { id: course.id }, { qs: { content: page.id } }))
      .withInertia()
      .loginAs(owner)
    learn.assertStatus(200)
    assert.equal(learn.inertiaProps.currentContent.description, '<p>a</p>')
  })
})
