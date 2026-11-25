import { test } from '@japa/runner'
import type { Assert } from '@japa/assert'
import type { Page } from 'playwright'
import limiter from '@adonisjs/limiter/services/main'
import User from '#models/user'
import type Course from '#models/course'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import { createCourse } from '#tests/functional/helpers/factories'
import { analyze } from '#tests/browser/helpers/axe'

/** UI-SPEC « Keyboard and screen reader » axe targets 1–5 (06-13): no critical/serious violation. */

const DESKTOP = { width: 1440, height: 900 }

let course: Course | null = null

async function open(visit: (url: string) => Promise<Page>, email: string) {
  const page = await visit('/login')
  await page.setViewportSize(DESKTOP)
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill('password')
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 5000 }),
    page.locator('button[type="submit"]').click(),
  ])
  // Drops the « Connexion réussie » toast
  await page.reload()
  return page
}

async function assertNoSeriousViolations(page: Page, assert: Assert, state: string) {
  // The YouTube player document is third-party markup we cannot change
  const results = await analyze(page, undefined, ['.ed-video iframe'])
  const serious = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious'
  )
  if (serious.length > 0) {
    console.log(
      `${state} a11y violations:`,
      serious.map((v) => `${v.id}: ${v.description} (${v.impact}) ${v.nodes[0]?.target}`)
    )
  }
  assert.equal(serious.length, 0, `${state}: ${serious.length} critical/serious a11y violations`)
}

async function fixture(html = '<p>Texte initial</p>') {
  const owner = await User.findByOrFail('email', 'teacher@edonis.test')
  course = await createCourse(owner, { title: `Accessibilité page ${Date.now()}` })
  const section = await CourseModule.create({
    courseId: course.id,
    title: 'S1',
    order: 1,
    isPublished: true,
  })
  const content = await CourseContent.create({
    moduleId: section.id,
    contentType: 'page',
    title: 'Page A',
    content: html,
    order: 1,
    isPublished: true,
  })
  return { course, section, content }
}

async function openEditor(page: Page, courseId: number, contentId: number) {
  await page.goto(`/courses/${courseId}/builder`)
  await page.waitForURL(`**/courses/${courseId}`)
  await page.goto(`/courses/${courseId}/learn?content=${contentId}`)
  await page.locator('#page-body[contenteditable="true"]').waitFor()
}

test.group('Page content accessibility (06-13)', (group) => {
  group.each.setup(() => limiter.clear())
  group.each.teardown(async () => {
    if (!course) return
    await course.delete()
    course = null
  })

  test('1. type chooser', async ({ visit, assert }) => {
    const f = await fixture()
    const page = await open(visit, 'teacher@edonis.test')
    await page.goto(`/courses/${f.course.id}/builder`)
    await page.waitForURL(`**/courses/${f.course.id}`)
    await page
      .locator(`[data-row-key="s-${f.section.id}"]`)
      .getByRole('button', { name: 'Contenu', exact: true })
      .click()
    await page.getByRole('dialog', { name: 'Ajouter une activité ou ressource' }).waitFor()

    await assertNoSeriousViolations(page, assert, 'Type chooser')
  })

  test('2. page form with sections open and the title error', async ({ visit, assert }) => {
    const f = await fixture()
    const page = await open(visit, 'teacher@edonis.test')
    await page.goto(`/courses/${f.course.id}/pages/create?section=${f.section.id}`)
    await page.getByRole('textbox', { name: 'Contenu de la page' }).waitFor()
    await page.locator('summary', { hasText: 'Disponibilité' }).click()
    await page.locator('summary', { hasText: 'Achèvement' }).click()
    await page.getByRole('button', { name: 'Enregistrer et revenir au cours' }).click()
    await page.getByText('Saisissez le nom de la page.').waitFor()
    assert.equal(await page.locator('details[open]').count(), 2)

    await assertNoSeriousViolations(page, assert, 'Page form')
  })

  test('3. in-place editor with a table, a callout and the toolbar focused', async ({
    visit,
    assert,
  }) => {
    const f = await fixture(
      '<p>Intro</p><table><tbody><tr><th scope="col">A</th><th scope="col">B</th></tr>' +
        '<tr><td>1</td><td>2</td></tr></tbody></table>' +
        '<div class="ed-callout ed-callout-tip" role="note" aria-label="Conseil"><p>Astuce</p></div>'
    )
    const page = await open(visit, 'teacher@edonis.test')
    await openEditor(page, f.course.id, f.content.id)
    await page.locator('#page-body').getByText('Intro').click()
    await page.keyboard.press('Alt+F10')
    await page.waitForFunction(`!!document.activeElement?.closest('[role="toolbar"]')`, undefined, {
      timeout: 2000,
    })
    assert.equal(await page.locator('#page-body table').count(), 1)

    await assertNoSeriousViolations(page, assert, 'In-place editor')
  })

  test('4. image dialog with « Format non accepté »', async ({ visit, assert }) => {
    const f = await fixture()
    const page = await open(visit, 'teacher@edonis.test')
    await openEditor(page, f.course.id, f.content.id)
    await page.locator('#page-body').click()
    await page.getByRole('button', { name: 'Image', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.waitFor()
    await dialog.locator('input[type="file"]').setInputFiles({
      name: 'notes.bmp',
      mimeType: 'image/bmp',
      buffer: Buffer.from('pas une image'),
    })
    await dialog.getByText('Format non accepté').waitFor()
    assert.isTrue(await dialog.isVisible())

    await assertNoSeriousViolations(page, assert, 'Image dialog')
  })

  test('5. learner view of the demo page, light then dark', async ({ visit, assert }) => {
    const demo = await CourseContent.query()
      .where('title', 'Bienvenue dans le cours')
      .preload('module')
      .firstOrFail()
    const url = `/courses/${demo.module.courseId}/learn?content=${demo.id}`
    const page = await open(visit, 'student@edonis.test')

    await page.goto(url)
    await page.locator('.ed-content [role="note"]').first().waitFor()
    await assertNoSeriousViolations(page, assert, 'Learner light')

    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto(url)
    await page.locator('.ed-content [role="note"]').first().waitFor()
    assert.isTrue(await page.evaluate('document.documentElement.classList.contains("dark")'))
    await assertNoSeriousViolations(page, assert, 'Learner dark')
  })
})
