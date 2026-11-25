import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import AppSetting from '#models/app_setting'
import AuditLog from '#models/audit_log'
import ContentFile from '#models/content_file'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import FileStorageService from '#services/file_storage_service'
import PageImageService, { PageImageError } from '#services/page_image_service'
import env from '#start/env'
import limiter from '@adonisjs/limiter/services/main'
import { createCourse, createUser, enrollUser } from './helpers/factories.js'

let storageRoot: string
let fixtures: string

async function jpegWithGpsAndOrientation6(): Promise<Buffer> {
  return sharp({ create: { width: 3000, height: 1000, channels: 3, background: '#c03' } })
    .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 51/1 24/1' } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer()
}

async function animatedGif(frames: number): Promise<Buffer> {
  // Each 4x4 frame encodes its index in black/white pixels: identical frames would be merged
  const raw = Buffer.alloc(16 * frames * 3)
  for (let f = 0; f < frames; f++) {
    for (let p = 0; p < 16; p++) {
      raw.fill((f >> p) & 1 ? 255 : 0, (f * 16 + p) * 3, (f * 16 + p + 1) * 3)
    }
  }
  return sharp(raw, { raw: { width: 4, height: 4 * frames, channels: 3, pageHeight: 4 } })
    .gif()
    .toBuffer()
}

async function tinyPng(color = '#0a0'): Promise<Buffer> {
  return sharp({ create: { width: 8, height: 8, channels: 3, background: color } })
    .png()
    .toBuffer()
}

async function writeFixture(name: string, bytes: Buffer | string): Promise<string> {
  const path = join(fixtures, name)
  await writeFile(path, bytes)
  return path
}

async function expectCode(promise: Promise<unknown>, code: string, assert: any) {
  try {
    await promise
    assert.fail(`expected PageImageError(${code})`)
  } catch (error) {
    assert.instanceOf(error, PageImageError)
    assert.equal((error as PageImageError).code, code)
  }
}

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'

function setupStorage(group: any) {
  group.each.setup(async () => {
    storageRoot = await mkdtemp(join(tmpdir(), 'edonis-page-images-'))
    fixtures = await mkdtemp(join(tmpdir(), 'edonis-page-images-fx-'))
    const previous = env.get('CONTENT_STORAGE_PATH')
    env.set('CONTENT_STORAGE_PATH', storageRoot)
    const cleanupDb = await testUtils.db().withGlobalTransaction()
    return async () => {
      await cleanupDb()
      env.set('CONTENT_STORAGE_PATH', previous ?? '')
      await rm(storageRoot, { recursive: true, force: true })
      await rm(fixtures, { recursive: true, force: true })
    }
  })
}

test.group('PageImageService', (group) => {
  setupStorage(group)

  test('re-encodes to WebP, max 2000 px, auto-oriented, without EXIF', async ({ assert }) => {
    const input = await jpegWithGpsAndOrientation6()
    const inputMeta = await sharp(input).metadata()
    assert.equal(inputMeta.orientation, 6)
    assert.isDefined(inputMeta.exif)

    const out = await new PageImageService().process(await writeFixture('gps.jpg', input))
    const meta = await sharp(out.outPath).metadata()
    await unlink(out.outPath)

    assert.equal(meta.format, 'webp')
    assert.equal(Math.max(meta.width!, meta.height!), 2000)
    assert.isBelow(meta.width!, meta.height!)
    assert.isUndefined(meta.exif)
    assert.deepEqual([out.width, out.height], [meta.width, meta.height])
  })

  test('keeps animated GIFs animated', async ({ assert }) => {
    const gif = await animatedGif(3)
    const { pages: inputPages } = await sharp(gif).metadata()
    assert.equal(inputPages, 3)

    const out = await new PageImageService().process(await writeFixture('anim.gif', gif))
    const meta = await sharp(out.outPath, { animated: true }).metadata()
    await unlink(out.outPath)

    assert.equal(meta.format, 'webp')
    assert.equal(meta.pages, 3)
    assert.equal(out.height, 4)
  })

  test('rejects SVG, non-images, pixel bombs and too many frames', async ({ assert }) => {
    const service = new PageImageService()
    await expectCode(service.process(await writeFixture('x.svg', SVG)), 'svg', assert)
    await expectCode(
      service.process(await writeFixture('fake.jpg', 'just some text')),
      'unreadable',
      assert
    )

    const bomb = await sharp({
      create: { width: 7000, height: 6000, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer()
    await expectCode(service.process(await writeFixture('bomb.png', bomb)), 'unreadable', assert)

    const longGif = await animatedGif(301)
    const { pages: longPages } = await sharp(longGif).metadata()
    assert.equal(longPages, 301)
    await expectCode(service.process(await writeFixture('long.gif', longGif)), 'unreadable', assert)
  }).timeout(60_000)

  test('same bytes twice give one file and refresh the staging row', async ({ assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const png = await tinyPng()
    const service = new PageImageService()

    const first = await service.storeForCourse(course, await writeFixture('a.png', png))
    await db
      .from('course_image_uploads')
      .where('course_id', course.id)
      .update({ created_at: '2000-01-01 00:00:00' })
    const second = await service.storeForCourse(course, await writeFixture('b.png', png))

    assert.equal(second.fileId, first.fileId)
    assert.equal(first.url, `/courses/${course.id}/images/${first.fileId}`)
    const rows = await db.from('course_image_uploads').where('course_id', course.id)
    assert.lengthOf(rows, 1)
    assert.notInclude(String(rows[0].created_at), '2000')

    const record = await ContentFile.findOrFail(first.fileId)
    assert.match(record.storagePath, /\.webp$/)
    const stored = await readFile(new FileStorageService().getFullPath(record))
    const { format: storedFormat } = await sharp(stored).metadata()
    assert.equal(storedFormat, 'webp')
  })
})

test.group('Page images - upload', (group) => {
  setupStorage(group)
  // User ids are reused after each rolled-back transaction: reset throttle counters
  group.each.setup(() => limiter.clear())

  test('course owner uploads a JPG and gets the JSON contract', async ({
    client,
    route,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const jpg = await sharp({ create: { width: 40, height: 20, channels: 3, background: '#123' } })
      .jpeg()
      .toBuffer()

    const response = await client
      .post(route('courses.images.store', { id: course.id }))
      .file('image', jpg, { filename: 'photo.jpg' })
      .withCsrfToken()
      .loginAs(owner)

    response.assertStatus(200)
    const body = response.body()
    assert.properties(body, ['fileId', 'url', 'width', 'height', 'size'])
    assert.equal(body.url, `/courses/${course.id}/images/${body.fileId}`)
    assert.deepEqual([body.width, body.height], [40, 20])

    const staged = await db
      .from('course_image_uploads')
      .where({ course_id: course.id, content_file_id: body.fileId })
      .first()
    assert.exists(staged)
    const audit = await AuditLog.query().where('action', 'page_image.upload').first()
    assert.exists(audit)
    assert.equal(audit!.userId, owner.id)
  })

  test('rejects oversize, wrong extension, SVG and disguised files with 422 codes', async ({
    client,
    route,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const settings = await AppSetting.getOrCreateActive()
    settings.pageImageMaxMb = 1
    await settings.save()

    const upload = (bytes: Buffer | string, filename: string) =>
      client
        .post(route('courses.images.store', { id: course.id }))
        .file('image', Buffer.from(bytes), { filename })
        .withCsrfToken()
        .loginAs(owner)

    const big = await upload(Buffer.alloc(1.1 * 1024 * 1024, 1), 'big.jpg')
    big.assertStatus(422)
    assert.equal(big.body().code, 'too_large')
    assert.equal(big.body().cap, 1)
    assert.isAbove(big.body().size, 1024 * 1024)

    const bmp = await upload('BM', 'old.bmp')
    bmp.assertStatus(422)
    assert.equal(bmp.body().code, 'type')

    const svg = await upload(SVG, 'logo.svg')
    svg.assertStatus(422)
    assert.equal(svg.body().code, 'svg')

    const fake = await upload('not an image at all', 'fake.jpg')
    fake.assertStatus(422)
    assert.equal(fake.body().code, 'unreadable')
  })

  test('only course editors may upload', async ({ client, route }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const otherTeacher = await createUser({ roles: ['teacher'] })
    const student = await createUser({ roles: ['student'] })
    const course = await createCourse(owner)
    await enrollUser(course, student)
    const png = await tinyPng()

    for (const user of [otherTeacher, student]) {
      const response = await client
        .post(route('courses.images.store', { id: course.id }))
        .file('image', png, { filename: 'a.png' })
        .withCsrfToken()
        .loginAs(user)
      response.assertStatus(403)
    }

    const anonymous = await client
      .post(route('courses.images.store', { id: course.id }))
      .file('image', png, { filename: 'a.png' })
      .withCsrfToken()
      .redirects(0)
    anonymous.assertStatus(302)
    anonymous.assertHeader('location', '/login')
  })

  test('the 31st upload within a minute is throttled', async ({ client, route }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const png = await tinyPng('#f80')

    const upload = () =>
      client
        .post(route('courses.images.store', { id: course.id }))
        .file('image', png, { filename: 'a.png' })
        .withCsrfToken()
        .loginAs(owner)

    for (let i = 0; i < 30; i++) {
      const ok = await upload()
      ok.assertStatus(200)
    }
    const throttled = await upload()
    throttled.assertStatus(429)
  }).timeout(60_000)
})

test.group('Page images - serving', (group) => {
  setupStorage(group)

  async function stagedImage() {
    const owner = await createUser({ roles: ['teacher'] })
    const student = await createUser({ roles: ['student'] })
    const course = await createCourse(owner)
    await enrollUser(course, student)
    const image = await new PageImageService().storeForCourse(
      course,
      await writeFixture(`s-${Date.now()}.png`, await tinyPng('#00f'))
    )
    return { owner, student, course, image }
  }

  test('staff read a staged image as nosniff WebP', async ({ client, route }) => {
    const { owner, course, image } = await stagedImage()

    const response = await client
      .get(route('courses.images.show', { id: course.id, fileId: image.fileId }))
      .loginAs(owner)

    response.assertStatus(200)
    response.assertHeader('content-type', 'image/webp')
    response.assertHeader('x-content-type-options', 'nosniff')
    response.assertHeader('cache-control', 'private, max-age=86400')
  })

  test('enrolled student cannot read a staged image', async ({ client, route }) => {
    const { student, course, image } = await stagedImage()

    const response = await client
      .get(route('courses.images.show', { id: course.id, fileId: image.fileId }))
      .loginAs(student)

    response.assertStatus(403)
  })

  test('enrolled student reads it once attached to a visible content', async ({
    client,
    route,
  }) => {
    const { student, course, image } = await stagedImage()
    const module = await CourseModule.create({
      courseId: course.id,
      title: 'Week 1',
      isPublished: true,
    })
    const content = await CourseContent.create({
      moduleId: module.id,
      contentType: 'page',
      title: 'Intro',
      isPublished: true,
    })
    await content.related('files').attach({
      [image.fileId]: { filename: 'image.webp', mime_type: 'image/webp' },
    })

    const response = await client
      .get(route('courses.images.show', { id: course.id, fileId: image.fileId }))
      .loginAs(student)

    response.assertStatus(200)
    response.assertHeader('content-type', 'image/webp')
  })

  test('staff of another course cannot read it through their course', async ({ client, route }) => {
    const { image } = await stagedImage()
    const otherOwner = await createUser({ roles: ['teacher'] })
    const otherCourse = await createCourse(otherOwner)

    const response = await client
      .get(route('courses.images.show', { id: otherCourse.id, fileId: image.fileId }))
      .loginAs(otherOwner)

    response.assertStatus(403)
  })

  test('unknown file is a 404', async ({ client, route }) => {
    const { owner, course } = await stagedImage()

    const response = await client
      .get(route('courses.images.show', { id: course.id, fileId: 999999 }))
      .loginAs(owner)

    response.assertStatus(404)
  })
})
