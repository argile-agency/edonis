import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import limiter from '@adonisjs/limiter/services/main'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import AppSetting from '#models/app_setting'
import AuditLog from '#models/audit_log'
import env from '#start/env'
import { safeFetchOverrides } from '../../app/helpers/safe_fetch.js'
import { createCourse, createUser, enrollUser } from './helpers/factories.js'
import { permissiveLookup, startImageServer, type TestHttpServer } from './helpers/http_server.js'

test.group('Page images - import from an address', (group) => {
  let server: TestHttpServer
  let base: string
  let storageRoot: string

  group.setup(async () => {
    server = await startImageServer()
    base = `http://images.test:${server.port}`
    return async () => {
      delete safeFetchOverrides.lookup
      delete safeFetchOverrides.allowedPorts
      delete safeFetchOverrides.timeoutMs
      await server.close()
    }
  })

  group.each.setup(async () => {
    // Point the route at the local server; literal internal addresses still hit the real check
    Object.assign(safeFetchOverrides, {
      lookup: permissiveLookup,
      allowedPorts: [80, 443, server.port],
    })
    await limiter.clear()
    storageRoot = await mkdtemp(join(tmpdir(), 'edonis-page-images-import-'))
    const previous = env.get('CONTENT_STORAGE_PATH')
    env.set('CONTENT_STORAGE_PATH', storageRoot)
    const cleanupDb = await testUtils.db().withGlobalTransaction()
    return async () => {
      await cleanupDb()
      env.set('CONTENT_STORAGE_PATH', previous ?? '')
      await rm(storageRoot, { recursive: true, force: true })
    }
  })

  test('course owner imports an image and gets the upload contract', async ({
    client,
    route,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)

    const response = await client
      .post(route('courses.images.import', { id: course.id }))
      .json({ url: `${base}/image.png?token=secret` })
      .withCsrfToken()
      .loginAs(owner)

    response.assertStatus(200)
    const body = response.body()
    assert.equal(body.url, `/courses/${course.id}/images/${body.fileId}`)
    assert.deepEqual([body.width, body.height], [30, 20])
    const staged = await db
      .from('course_image_uploads')
      .where({ course_id: course.id, content_file_id: body.fileId })
      .first()
    assert.exists(staged)

    const audit = await AuditLog.query().where('action', 'page_image.import').firstOrFail()
    assert.equal(audit.userId, owner.id)
    const metadata = JSON.stringify(audit.metadata)
    assert.include(metadata, `images.test:${server.port}`)
    assert.notInclude(metadata, 'secret')
  })

  test('maps each failure to its 422 code', async ({ client, route, assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const settings = await AppSetting.getOrCreateActive()
    settings.pageImageMaxMb = 1
    await settings.save()

    const importUrl = (url: unknown) =>
      client
        .post(route('courses.images.import', { id: course.id }))
        .json({ url })
        .withCsrfToken()
        .loginAs(owner)

    const cases: Array<[unknown, Record<string, unknown>]> = [
      ['http://127.0.0.1/x', { code: 'ssrf' }],
      ['http://[::ffff:127.0.0.1]/x', { code: 'ssrf' }],
      [`${base}/redirect?to=${encodeURIComponent('http://169.254.169.254/')}`, { code: 'ssrf' }],
      [`${base}/text`, { code: 'not_image' }],
      [`${base}/svg`, { code: 'svg' }],
      [`${base}/404`, { code: 'http', status: 404 }],
      ['ftp://example.com/a.png', { code: 'invalid' }],
      ['not a url', { code: 'invalid' }],
      ['', { code: 'invalid' }],
      [42, { code: 'invalid' }],
    ]
    for (const [url, expected] of cases) {
      const response = await importUrl(url)
      response.assertStatus(422)
      assert.deepInclude(response.body(), expected, String(url))
    }

    const big = await importUrl(`${base}/big`)
    big.assertStatus(422)
    assert.equal(big.body().code, 'too_large')
    assert.equal(big.body().cap, 1)
    assert.isAbove(big.body().size, 1024 * 1024)

    safeFetchOverrides.timeoutMs = 500
    try {
      const slow = await importUrl(`${base}/slow`)
      slow.assertStatus(422)
      assert.equal(slow.body().code, 'timeout')
    } finally {
      delete safeFetchOverrides.timeoutMs
    }
  }).timeout(30_000)

  test('only course editors may import', async ({ client, route }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const student = await createUser({ roles: ['student'] })
    await enrollUser(course, student)
    const otherTeacher = await createUser({ roles: ['teacher'] })

    for (const user of [student, otherTeacher]) {
      const response = await client
        .post(route('courses.images.import', { id: course.id }))
        .json({ url: `${base}/image.png` })
        .withCsrfToken()
        .loginAs(user)
      response.assertStatus(403)
    }
  })

  test('shares the upload limiter', async ({ client, route }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    for (let i = 0; i < 30; i++) {
      await client
        .post(route('courses.images.import', { id: course.id }))
        .json({ url: '' })
        .withCsrfToken()
        .loginAs(owner)
    }
    const upload = await client
      .post(route('courses.images.store', { id: course.id }))
      .withCsrfToken()
      .loginAs(owner)
    upload.assertStatus(429)
  })
})
