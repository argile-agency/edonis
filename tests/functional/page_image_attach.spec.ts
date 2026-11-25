import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { createHash } from 'node:crypto'
import ContentFile from '#models/content_file'
import type Course from '#models/course'
import CourseContent from '#models/course_content'
import CourseModule from '#models/course_module'
import { sanitizeRich } from '../../app/helpers/rich_html.js'
import { syncPageImages } from '#services/page_image_attach_service'
import { createCourse, createUser, uniqueSuffix } from '#tests/functional/helpers/factories'

/**
 * Attach on save (D-16, research Pattern 5, Pitfall 3): only images staged for or attached
 * in the page's own course survive, and the pivot mirrors the HTML.
 */

const NOW = DateTime.now().startOf('second')
const fmt = (d: DateTime) => d.toFormat(db.connection().dialect.dateTimeFormat)

async function page(course: Course, title = 'Page') {
  const module = await CourseModule.create({
    courseId: course.id,
    title: 'S',
    order: 1,
    isPublished: true,
  })
  return CourseContent.create({
    moduleId: module.id,
    contentType: 'page',
    title,
    content: '',
    order: 1,
    isPublished: true,
  })
}

async function file() {
  return ContentFile.create({
    storagePath: `ab/${uniqueSuffix()}.webp`,
    size: 4,
    checksum: createHash('sha256').update(uniqueSuffix()).digest('hex'),
  })
}

async function stage(courseId: number, fileId: number, at = NOW) {
  await db
    .table('course_image_uploads')
    .insert({ course_id: courseId, content_file_id: fileId, created_at: fmt(at) })
}

async function pivot(contentId: number) {
  return db
    .from('content_content_files')
    .where('course_content_id', contentId)
    .select('content_file_id', 'filename', 'mime_type')
}

const img = (courseId: number, fileId: number) =>
  `<img src="/courses/${courseId}/images/${fileId}" alt="x" />`

async function save(content: CourseContent, courseId: number, html: string, now = NOW) {
  return db.transaction((trx) => syncPageImages(trx, content, courseId, html, now))
}

test.group('page images | attach on save', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  async function twoCourses() {
    const owner = await createUser({ roles: ['teacher'] })
    return { a: await createCourse(owner), b: await createCourse(owner) }
  }

  test('keeps an image staged for the course and attaches it as webp', async ({ assert }) => {
    const { a } = await twoCourses()
    const p = await page(a)
    const f = await file()
    await stage(a.id, f.id)

    const html = `<p>Hi</p>${img(a.id, f.id)}`
    const out = await save(p, a.id, html)

    assert.include(out.html, `/courses/${a.id}/images/${f.id}`)
    assert.deepEqual(out.removed, [])
    const rows = await pivot(p.id)
    assert.lengthOf(rows, 1)
    assert.equal(Number(rows[0].content_file_id), f.id)
    assert.equal(rows[0].filename, `image-${f.id}.webp`)
    assert.equal(rows[0].mime_type, 'image/webp')
  })

  test('strips an image whose URL names another course', async ({ assert }) => {
    const { a, b } = await twoCourses()
    const p = await page(a)
    const f = await file()
    await stage(a.id, f.id)
    await stage(b.id, f.id)

    const out = await save(p, a.id, `<p>Hi</p>${img(b.id, f.id)}`)

    assert.notInclude(out.html, '<img')
    assert.include(out.html, '<p>Hi</p>')
    assert.deepEqual(out.removed, ['image non autorisée'])
    assert.lengthOf(await pivot(p.id), 0)
  })

  test('strips an image staged only for another course (IDOR)', async ({ assert }) => {
    const { a, b } = await twoCourses()
    const p = await page(a)
    const f = await file()
    await stage(b.id, f.id)
    const other = await page(b, 'B page')
    await other.related('files').attach({ [f.id]: { filename: 'x', mime_type: 'image/webp' } })

    const out = await save(p, a.id, `${img(a.id, f.id)}${img(a.id, f.id)}`)

    assert.notInclude(out.html, '<img')
    assert.deepEqual(out.removed, ['image non autorisée'])
    assert.lengthOf(await pivot(p.id), 0)
  })

  test('keeps an image attached to another page of the same course', async ({ assert }) => {
    const { a } = await twoCourses()
    const p = await page(a)
    const sibling = await page(a, 'Sibling')
    const f = await file()
    await sibling.related('files').attach({ [f.id]: { filename: 'x', mime_type: 'image/webp' } })

    const out = await save(p, a.id, img(a.id, f.id))

    assert.include(out.html, `/courses/${a.id}/images/${f.id}`)
    assert.deepEqual(out.removed, [])
    assert.lengthOf(await pivot(p.id), 1)
  })

  test('detaching an image removes the pivot row and re-stages it', async ({ assert }) => {
    const { a } = await twoCourses()
    const p = await page(a)
    const f = await file()
    const g = await file()
    await stage(a.id, f.id, NOW.minus({ days: 5 }))
    await stage(a.id, g.id, NOW.minus({ days: 5 }))
    await save(p, a.id, `${img(a.id, f.id)}${img(a.id, g.id)}`, NOW.minus({ days: 5 }))
    // housekeeping removed f's staging row: it lives on the pivot only
    await db.from('course_image_uploads').where('content_file_id', f.id).delete()

    const later = NOW.plus({ hours: 1 })
    const out = await save(p, a.id, `<p>x</p>${img(a.id, g.id)}`, later)

    assert.deepEqual(out.removed, [])
    const rows = await pivot(p.id)
    assert.deepEqual(
      rows.map((r) => Number(r.content_file_id)),
      [g.id]
    )
    const restaged = await db
      .from('course_image_uploads')
      .where({ course_id: a.id, content_file_id: f.id })
      .where('created_at', '>=', fmt(NOW))
      .select('created_at')
    assert.lengthOf(restaged, 1)
  })

  test('leaves the rest of the sanitized markup byte-identical', async ({ assert }) => {
    const { a } = await twoCourses()
    const p = await page(a)
    const { html } = sanitizeRich(
      '<div class="ed-callout ed-callout-tip" role="note" aria-label="Conseil"><p style="text-align:center">Tip &amp; <strong>bold</strong></p></div>' +
        '<table><thead><tr><th scope="col">H</th></tr></thead><tbody><tr><td colspan="2">1 &lt; 2</td></tr></tbody></table>' +
        '<div class="ed-video"><iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk" title="v" allowfullscreen></iframe></div>' +
        '<pre><code class="language-javascript">a &amp;&amp; b</code></pre><p>a<br />b</p><hr />',
      'page',
      'save'
    )

    const out = await save(p, a.id, html)

    assert.equal(out.html, html)
    assert.deepEqual(out.removed, [])
  })

  test('refuses contents that are not pages', async ({ assert }) => {
    const { a } = await twoCourses()
    const p = await page(a)
    p.contentType = 'file'
    await assert.rejects(() => save(p, a.id, '<p>x</p>'))
  })
})
