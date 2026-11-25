import { test } from '@japa/runner'
import limiter from '@adonisjs/limiter/services/main'
import type { Page } from 'playwright'
import User from '#models/user'
import type Course from '#models/course'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import { createCourse } from '#tests/functional/helpers/factories'

/** Page form, create and settings modes (UI-SPEC S3, PAGE-01). */

const UNSAVED_PROMPT = 'Vous avez des modifications non enregistrées. Quitter sans enregistrer ?'

let course: Course | null = null

async function createFixture() {
  const owner = await User.findByOrFail('email', 'teacher@edonis.test')
  course = await createCourse(owner)
  const section = await CourseModule.create({
    courseId: course.id,
    title: 'Section 1',
    order: 1,
    isPublished: true,
  })
  return { course, section }
}

async function login(page: Page) {
  await page.locator('input[type="email"]').fill('teacher@edonis.test')
  await page.locator('input[type="password"]').fill('password')
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 5000 }),
    page.locator('button[type="submit"]').click(),
  ])
}

async function open(visit: (url: string) => Promise<Page>, url: string) {
  const page = await visit('/login')
  await login(page)
  await page.goto(url)
  return page
}

const editorSurface = (page: Page) => page.getByRole('textbox', { name: 'Contenu de la page' })

test.group('Page form', (group) => {
  // The server runs in this process: reset the per-IP loginThrottle (5/min) between tests.
  group.each.setup(() => limiter.clear())
  group.each.teardown(async () => {
    await course?.delete()
    course = null
  })

  test('create form shows the header and refuses an empty submit', async ({ visit, assert }) => {
    const f = await createFixture()
    const page = await open(visit, `/courses/${f.course.id}/pages/create?section=${f.section.id}`)

    assert.isTrue(await page.getByRole('navigation').first().isVisible())
    await page.getByRole('heading', { level: 1, name: 'Nouvelle page' }).waitFor()
    await editorSurface(page).waitFor()

    await page.getByRole('button', { name: 'Enregistrer et revenir au cours' }).click()
    await page.getByText('Saisissez le nom de la page.').waitFor()
    await page.getByText('Saisissez le contenu de la page.').waitFor()
    assert.equal(await page.evaluate('document.activeElement?.id'), 'page-title')
    await page.assertPath(`/courses/${f.course.id}/pages/create`)
    // The content error is announced with the editor surface.
    assert.include(
      (await editorSurface(page).getAttribute('aria-describedby')) ?? '',
      'page-content-error'
    )
  })

  test('« Enregistrer et afficher » opens the new draft page', async ({ visit, assert }) => {
    const f = await createFixture()
    const page = await open(visit, `/courses/${f.course.id}/pages/create?section=${f.section.id}`)

    await page.locator('#page-title').fill('Page de test')
    await editorSurface(page).click()
    await page.keyboard.type('Bonjour')
    await Promise.all([
      page.waitForURL(`**/courses/${f.course.id}/learn?content=*`),
      page.getByRole('button', { name: 'Enregistrer et afficher' }).click(),
    ])

    const created = await CourseContent.query()
      .where('module_id', f.section.id)
      .where('title', 'Page de test')
      .firstOrFail()
    assert.equal(created.contentType, 'page')
    assert.isFalse(created.isPublished)
    assert.include(page.url(), `/courses/${f.course.id}/learn?content=${created.id}`)
    await page.locator('.ed-content').getByText('Bonjour').first().waitFor()
    assert.include(created.content ?? '', 'Bonjour')
  })

  test('settings mode has no content section and saves back to the course', async ({
    visit,
    assert,
  }) => {
    const f = await createFixture()
    const existing = await CourseContent.create({
      moduleId: f.section.id,
      contentType: 'page',
      title: 'Ancien nom',
      content: '<p>Corps</p>',
      order: 1,
      isPublished: false,
    })
    const page = await open(visit, `/courses/${f.course.id}/contents/${existing.id}/settings`)

    await page.getByRole('heading', { level: 1, name: 'Paramètres de la page' }).waitFor()
    assert.equal(await page.getByRole('heading', { name: 'Contenu', exact: true }).count(), 0)

    await page.locator('#page-title').fill('Nouveau nom')
    await Promise.all([
      page.waitForURL(`**/courses/${f.course.id}`),
      page.getByRole('button', { name: 'Enregistrer et revenir au cours' }).click(),
    ])
    await page.assertPath(`/courses/${f.course.id}`)
    await existing.refresh()
    assert.equal(existing.title, 'Nouveau nom')
    assert.equal(existing.content, '<p>Corps</p>')
  })

  test('leaving a dirty form asks first, dismissing stays', async ({ visit, assert }) => {
    const f = await createFixture()
    const url = `/courses/${f.course.id}/pages/create?section=${f.section.id}`
    const page = await open(visit, url)

    await page.locator('#page-title').fill('Brouillon')
    let message = ''
    page.once('dialog', (dialog) => {
      message = dialog.message()
      void dialog.dismiss()
    })
    await page.getByRole('link', { name: /Retour au cours/ }).click()
    await page.waitForTimeout(300)

    assert.equal(message, UNSAVED_PROMPT)
    await page.assertPath(`/courses/${f.course.id}/pages/create`)
    assert.equal(await page.locator('#page-title').inputValue(), 'Brouillon')
  })
})
