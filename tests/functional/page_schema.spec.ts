import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { createHash } from 'node:crypto'
import AppSetting from '#models/app_setting'
import ContentFile from '#models/content_file'
import CourseContent from '#models/course_content'
import CourseModule from '#models/course_module'
import { imageMaxMb } from '../../app/helpers/image_cap.js'
import { createCourse, createUser, uniqueSuffix } from './helpers/factories.js'

async function fixture() {
  const owner = await createUser({ roles: ['teacher'] })
  const course = await createCourse(owner)
  const module = await CourseModule.create({
    courseId: course.id,
    title: 'Section',
    order: 1,
    isPublished: true,
  })
  return { course, module }
}

test.group('Phase 6 schema', (group) => {
  group.each.setup(async () => {
    const rollback = await testUtils.db().withGlobalTransaction()
    await AppSetting.query().delete()
    return rollback
  })

  test('showDescription is stored and read back as a boolean', async ({ assert }) => {
    const { module } = await fixture()
    const base = { moduleId: module.id, contentType: 'page' as const, title: 'P', order: 1 }

    const shown = await CourseContent.create({ ...base, showDescription: true })
    const hidden = await CourseContent.create({ ...base, order: 2 })

    const [shownRow, hiddenRow] = await Promise.all([
      CourseContent.findOrFail(shown.id),
      CourseContent.findOrFail(hidden.id),
    ])
    assert.strictEqual(shownRow.showDescription, true)
    assert.strictEqual(hiddenRow.showDescription, false)
  })

  test('a fresh install caps page images at 5 Mo', async ({ assert }) => {
    const settings = await AppSetting.getOrCreateActive()
    assert.strictEqual(Number(settings.pageImageMaxMb), 5)
  })

  test('imageMaxMb follows the platform setting', async ({ assert }) => {
    const { course } = await fixture()
    assert.equal(await imageMaxMb(course), 5)

    const settings = await AppSetting.getOrCreateActive()
    settings.pageImageMaxMb = 12
    await settings.save()

    assert.equal(await imageMaxMb(course), 12)
  })

  test('staged images are dropped with their course', async ({ assert }) => {
    const { course } = await fixture()
    const file = await ContentFile.create({
      storagePath: `ab/${uniqueSuffix()}.png`,
      size: 4,
      checksum: createHash('sha256').update(uniqueSuffix()).digest('hex'),
    })
    await db.table('course_image_uploads').insert({
      course_id: course.id,
      content_file_id: file.id,
      created_at: new Date(),
    })

    await db.from('courses').where('id', course.id).delete()

    const rows = await db.from('course_image_uploads').where('content_file_id', file.id)
    assert.lengthOf(rows, 0)
  })
})
