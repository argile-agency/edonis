import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import AppSetting from '#models/app_setting'
import Course from '#models/course'
import env from '#start/env'
import { imageMaxMb } from '../../app/helpers/image_cap.js'
import { createCourse, createUser } from './helpers/factories.js'

async function setPlatformCap(mb: number) {
  const settings = await AppSetting.getOrCreateActive()
  settings.pageImageMaxMb = mb
  await settings.save()
}

test.group('Course image cap (D-14 second level)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('effective cap is min(course, platform)', async ({ assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    await setPlatformCap(5)

    assert.equal(await imageMaxMb(course), 5)

    course.imageMaxMb = 2
    await course.save()
    assert.equal(await imageMaxMb(course), 2)

    await setPlatformCap(1)
    assert.equal(await imageMaxMb(course), 1)
    await course.refresh()
    assert.equal(course.imageMaxMb, 2)
  })

  test('update validates the course cap against the platform cap', async ({ client, assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    await setPlatformCap(5)

    const put = (cap: unknown) =>
      client
        .put(`/courses/${course.id}`)
        .json({ imageMaxMb: cap })
        .withCsrfToken()
        .redirects(0)
        .loginAs(owner)

    const above = await put(6)
    assert.include(
      JSON.stringify(above.flashMessage('inputErrorsBag.imageMaxMb') ?? above.body()),
      'La limite ne peut pas dépasser 5 Mo, celle de la plateforme.'
    )
    for (const invalid of [0, 2.5]) {
      const response = await put(invalid)
      assert.isDefined(response.flashMessage('inputErrorsBag.imageMaxMb') ?? response.body().errors)
    }
    await course.refresh()
    assert.isNull(course.imageMaxMb)

    const saved = await put(3)
    saved.assertStatus(302)
    await course.refresh()
    assert.equal(course.imageMaxMb, 3)

    const cleared = await put(null)
    cleared.assertStatus(302)
    await course.refresh()
    assert.isNull(course.imageMaxMb)
  })

  test('courses/edit props include the platform cap', async ({ client, assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    await setPlatformCap(7)

    const response = await client.get(`/courses/${course.id}/edit`).withInertia().loginAs(owner)
    response.assertStatus(200)
    assert.equal((response.inertiaProps as { platformImageMaxMb: number }).platformImageMaxMb, 7)
  })

  test('an upload above the course cap is refused with that cap', async ({
    client,
    route,
    assert,
  }) => {
    const storageRoot = await mkdtemp(join(tmpdir(), 'edonis-course-cap-'))
    const previous = env.get('CONTENT_STORAGE_PATH')
    env.set('CONTENT_STORAGE_PATH', storageRoot)
    try {
      const owner = await createUser({ roles: ['teacher'] })
      const course = await createCourse(owner)
      await setPlatformCap(5)
      await Course.query().where('id', course.id).update({ image_max_mb: 2 })

      const response = await client
        .post(route('courses.images.store', { id: course.id }))
        .file('image', Buffer.alloc(3 * 1024 * 1024, 1), { filename: 'big.jpg' })
        .withCsrfToken()
        .loginAs(owner)

      response.assertStatus(422)
      assert.equal(response.body().code, 'too_large')
      assert.equal(response.body().cap, 2)
    } finally {
      env.set('CONTENT_STORAGE_PATH', previous ?? '')
      await rm(storageRoot, { recursive: true, force: true })
    }
  })
})
