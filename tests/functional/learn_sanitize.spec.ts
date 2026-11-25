import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import { createCourse, createUser } from '#tests/functional/helpers/factories'

/**
 * courses/learn injects a page content's HTML with dangerouslySetInnerHTML:
 * the controller must hand it over sanitized (stored XSS otherwise).
 */
async function learnWith(contentType: 'page' | 'link', content: string) {
  const owner = await createUser({ roles: ['teacher'] })
  const course = await createCourse(owner)
  const section = await CourseModule.create({ courseId: course.id, title: 'S', isPublished: true })
  await CourseContent.create({
    moduleId: section.id,
    contentType,
    title: 'C',
    isPublished: true,
    content,
  })
  return { owner, course }
}

test.group('Courses - learn page content sanitizing', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('page HTML loses scripts, handlers, frames, unsafe links and foreign images', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course } = await learnWith(
      'page',
      '<h2>Titre</h2><p onclick="x()">Texte <strong>gras</strong></p>' +
        '<img src="/uploads/a.png" onerror="alert(1)"><script>alert(1)</script>' +
        '<iframe src="https://evil.example"></iframe><a href="javascript:alert(1)">lien</a>'
    )

    const response = await client
      .get(route('courses.learn', { id: course.id }))
      .withInertia()
      .loginAs(owner)

    response.assertStatus(200)
    response.assertInertiaComponent('courses/learn')
    const html: string = response.inertiaProps.currentContent.content
    for (const kept of ['<h2>Titre</h2>', '<strong>gras</strong>', 'lien']) {
      assert.include(html, kept)
    }
    // D-26: legacy images outside /courses/:id/images/ disappear at render
    for (const dropped of [
      '/uploads/a.png',
      'onerror',
      'onclick',
      '<script',
      'alert',
      '<iframe',
      'javascript:',
    ]) {
      assert.notInclude(html, dropped)
    }
  })

  test('course images keep their place without handlers and gain render attributes', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course } = await learnWith('page', '')
    const page = await CourseContent.query().where('content_type', 'page').firstOrFail()
    page.content =
      `<p><img src="/courses/${course.id}/images/1" alt="" onerror="alert(1)" /></p>` +
      '<p><span class="fixed inset-0" style="color:red">voile</span></p>' +
      '<table><tbody><tr><td>cellule</td></tr></tbody></table>'
    await page.save()

    const response = await client
      .get(route('courses.learn', { id: course.id }))
      .withInertia()
      .loginAs(owner)

    response.assertStatus(200)
    assert.equal(
      response.inertiaProps.currentContent.content,
      `<p><img loading="lazy" src="/courses/${course.id}/images/1" alt="" /></p>` +
        '<p>voile</p>' +
        '<div class="ed-table" tabindex="0" role="region" aria-label="Tableau">' +
        '<table><tbody><tr><td>cellule</td></tr></tbody></table></div>'
    )
  })

  test('only centred or right alignment survives; free styles, classes and link attributes go', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course } = await learnWith(
      'page',
      '<h2 style="text-align: center; color: #c00; position: fixed; z-index: 99" class="fixed inset-0">A</h2>' +
        '<p style="font-size: 1.25rem; margin-left: -500px; background: url(https://evil.example/x.png)">B</p>' +
        '<a href="https://x.org" target="_blank" rel="noopener" style="display: none">C</a>'
    )

    const response = await client
      .get(route('courses.learn', { id: course.id }))
      .withInertia()
      .loginAs(owner)

    response.assertStatus(200)
    assert.equal(
      response.inertiaProps.currentContent.content,
      '<h2 style="text-align:center">A</h2><p>B</p><a href="https://x.org">C</a>'
    )
  })

  test('content of other types is plain text and stays untouched', async ({
    client,
    route,
    assert,
  }) => {
    const { owner, course } = await learnWith('link', 'a < b & c')

    const response = await client
      .get(route('courses.learn', { id: course.id }))
      .withInertia()
      .loginAs(owner)

    response.assertStatus(200)
    assert.equal(response.inertiaProps.currentContent.content, 'a < b & c')
  })
})
