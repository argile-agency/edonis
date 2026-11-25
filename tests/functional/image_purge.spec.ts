import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import ContentFile from '#models/content_file'
import type Course from '#models/course'
import CourseContent from '#models/course_content'
import CourseModule from '#models/course_module'
import FileStorageService from '#services/file_storage_service'
import ImagePurgeService from '#services/image_purge_service'
import { syncPageImages } from '#services/page_image_attach_service'
import TrashPurgeService from '#services/trash_purge_service'
import { createCourse, createUser, uniqueSuffix } from '#tests/functional/helpers/factories'

/**
 * 48 h orphan image purge inside trash:purge (D-16, research Pattern 5). `now` is passed
 * explicitly instead of sleeping.
 */

const NOW = DateTime.now().startOf('second')
const fmt = (d: DateTime) => d.toFormat(db.connection().dialect.dateTimeFormat)

async function page(course: Course) {
  const module = await CourseModule.create({
    courseId: course.id,
    title: 'S',
    order: 1,
    isPublished: true,
  })
  return CourseContent.create({
    moduleId: module.id,
    contentType: 'page',
    title: 'P',
    content: '',
    order: 1,
    isPublished: true,
  })
}

async function stage(courseId: number, fileId: number, at: DateTime) {
  await db
    .table('course_image_uploads')
    .insert({ course_id: courseId, content_file_id: fileId, created_at: fmt(at) })
}

const exists = async (id: number) => (await ContentFile.find(id)) !== null
async function stagingRows(fileId: number) {
  const rows = await db.from('course_image_uploads').where('content_file_id', fileId)
  return rows.length
}

test.group('page images | 48 h purge', (group) => {
  let root: string
  let storage: FileStorageService
  let course: Course

  async function image() {
    const storagePath = `ab/${uniqueSuffix()}.webp`
    const absolute = join(storage.basePath, storagePath)
    await mkdir(dirname(absolute), { recursive: true })
    await writeFile(absolute, 'blob')
    const file = await ContentFile.create({
      storagePath,
      size: 4,
      checksum: createHash('sha256').update(uniqueSuffix()).digest('hex'),
    })
    return { file, absolute }
  }

  const purge = (now: DateTime, dryRun = false) =>
    ImagePurgeService.purgeOrphans({ now, dryRun, storage })

  group.each.setup(async () => {
    root = await mkdtemp(join(tmpdir(), 'edonis-image-purge-'))
    storage = new FileStorageService(join(root, 'content_files'))
    const rollback = await testUtils.db().withGlobalTransaction()
    course = await createCourse(await createUser({ roles: ['teacher'] }))
    return async () => {
      await rollback()
      await rm(root, { recursive: true, force: true })
    }
  })

  test('deletes an image staged 49 h ago and never attached, with its blob', async ({ assert }) => {
    const { file, absolute } = await image()
    await stage(course.id, file.id, NOW.minus({ hours: 49 }))

    const result = await purge(NOW)

    assert.include(result.fileIds, file.id)
    assert.isFalse(await exists(file.id))
    assert.equal(await stagingRows(file.id), 0)
    assert.isFalse(existsSync(absolute))
  })

  test('keeps an image staged 47 h ago', async ({ assert }) => {
    const { file, absolute } = await image()
    await stage(course.id, file.id, NOW.minus({ hours: 47 }))

    const result = await purge(NOW)

    assert.notInclude(result.fileIds, file.id)
    assert.isTrue(await exists(file.id))
    assert.isTrue(existsSync(absolute))
  })

  test('keeps an attached image and housekeeps its old staging row', async ({ assert }) => {
    const { file, absolute } = await image()
    await stage(course.id, file.id, NOW.minus({ hours: 72 }))
    const p = await page(course)
    await p.related('files').attach({ [file.id]: { filename: 'i', mime_type: 'image/webp' } })

    const result = await purge(NOW)

    assert.notInclude(result.fileIds, file.id)
    assert.isAtLeast(result.housekept, 1)
    assert.isTrue(await exists(file.id))
    assert.isTrue(existsSync(absolute))
    assert.equal(await stagingRows(file.id), 0)
  })

  test('attach, housekeep, detach, then purge 49 h later deletes the image', async ({ assert }) => {
    const { file, absolute } = await image()
    const p = await page(course)
    const html = `<img src="/courses/${course.id}/images/${file.id}" alt="" />`
    const t0 = NOW.minus({ days: 10 })
    await stage(course.id, file.id, t0)
    await db.transaction((trx) => syncPageImages(trx, p, course.id, html, t0))

    await purge(t0.plus({ hours: 49 }))
    assert.equal(await stagingRows(file.id), 0)
    assert.isTrue(await exists(file.id))

    const t = NOW.minus({ days: 5 })
    await db.transaction((trx) => syncPageImages(trx, p, course.id, '<p>gone</p>', t))
    const early = await purge(t.plus({ hours: 47 }))
    assert.notInclude(early.fileIds, file.id)

    const result = await purge(t.plus({ hours: 49 }))
    assert.include(result.fileIds, file.id)
    assert.isFalse(await exists(file.id))
    assert.isFalse(existsSync(absolute))
  })

  test('keeps an image while any of its staging rows is recent', async ({ assert }) => {
    const other = await createCourse(await createUser({ roles: ['teacher'] }))
    const { file } = await image()
    await stage(course.id, file.id, NOW.minus({ hours: 100 }))
    await stage(other.id, file.id, NOW.minus({ hours: 1 }))

    const result = await purge(NOW)

    assert.notInclude(result.fileIds, file.id)
    assert.isTrue(await exists(file.id))
    assert.equal(await stagingRows(file.id), 2)
  })

  test('dry run reports and deletes nothing', async ({ assert }) => {
    const { file, absolute } = await image()
    await stage(course.id, file.id, NOW.minus({ hours: 49 }))
    const attached = await image()
    await stage(course.id, attached.file.id, NOW.minus({ hours: 49 }))
    const p = await page(course)
    await p.related('files').attach({ [attached.file.id]: { filename: 'i', mime_type: 'x' } })

    const result = await purge(NOW, true)

    assert.include(result.fileIds, file.id)
    assert.isAtLeast(result.housekept, 1)
    assert.isTrue(await exists(file.id))
    assert.isTrue(existsSync(absolute))
    assert.equal(await stagingRows(file.id), 1)
    assert.equal(await stagingRows(attached.file.id), 1)
  })

  test('trash forceDelete keeps a file staged less than 48 h ago', async ({ assert }) => {
    const p = await page(course)
    const recent = await image()
    const old = await image()
    for (const f of [recent, old]) {
      await p.related('files').attach({ [f.file.id]: { filename: 'i', mime_type: 'image/webp' } })
    }
    await stage(course.id, recent.file.id, NOW.minus({ hours: 1 }))
    await stage(course.id, old.file.id, NOW.minus({ hours: 49 }))
    await db
      .from('course_contents')
      .where('id', p.id)
      .update({ deleted_at: fmt(NOW.minus({ days: 1 })) })

    const result = await db.transaction((trx) =>
      TrashPurgeService.forceDelete(trx, course.id, { sectionIds: [], contentIds: [p.id] }, NOW)
    )

    assert.deepEqual(result.fileIds, [old.file.id])
    assert.isTrue(await exists(recent.file.id))
    assert.isFalse(await exists(old.file.id))
  })
})
