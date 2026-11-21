import { test } from '@japa/runner'
import limiter from '@adonisjs/limiter/services/main'
import type { Page } from 'playwright'
import User from '#models/user'
import type Course from '#models/course'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import CourseEnrollment from '#models/course_enrollment'
import { createCourse, enrollUser } from '#tests/functional/helpers/factories'

/**
 * Merged course page (Phase 5.4): the learner « Cours » tab, page state kept
 * across the edit-mode toggle and tab changes, and the 5.3 CR-01 prompt when
 * edit mode is turned off with saves still pending.
 */

const DESKTOP = { width: 1440, height: 900 }
const LEAVE_PROMPT = 'Des modifications sont en cours d’enregistrement. Quitter quand même ?'

interface Fixture {
  course: Course
  s1: CourseModule
  s2: CourseModule
  s11: CourseModule
  c1: CourseContent
  c2: CourseContent
}

let fixture: Fixture | null = null

async function createFixture(): Promise<Fixture> {
  const owner = await User.findByOrFail('email', 'teacher@edonis.test')
  const course = await createCourse(owner)
  const section = (title: string, order: number, parentId: number | null = null) =>
    CourseModule.create({ courseId: course.id, title, order, parentId, isPublished: true })
  const s1 = await section('S1', 1)
  const s2 = await section('S2', 2)
  const s11 = await section('S11', 1, s1.id)
  const content = (title: string, order: number) =>
    CourseContent.create({
      moduleId: s1.id,
      contentType: 'page',
      title,
      content: 'Corps',
      order,
      isPublished: true,
    })
  const c1 = await content('Contenu A', 1)
  const c2 = await content('Contenu B', 2)
  return { course, s1, s2, s11, c1, c2 }
}

async function login(page: Page, email: string) {
  await page.goto('/login')
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill('password')
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 5000 }),
    page.locator('button[type="submit"]').click(),
  ])
  // Reload drops the « Connexion réussie » toast, which sits over the header controls
  await page.reload()
}

async function openCoursePage(visit: (url: string) => Promise<Page>, f: Fixture, email: string) {
  const page = await visit('/')
  await page.setViewportSize(DESKTOP)
  await login(page, email)
  await page.goto(`/courses/${f.course.id}`)
  await page.waitForLoadState('networkidle')
  return page
}

/** GET /builder turns edit mode on and redirects to /courses/:id. */
async function openInEditMode(visit: (url: string) => Promise<Page>, f: Fixture) {
  const page = await openCoursePage(visit, f, 'teacher@edonis.test')
  await page.goto(`/courses/${f.course.id}/builder`)
  await page.waitForURL(`**/courses/${f.course.id}`)
  await page.locator('[data-row-key]').first().waitFor()
  return page
}

const row = (page: Page, key: string) => page.locator(`[data-row-key="${key}"]`)
const editSwitch = (page: Page) => page.locator('#edit-mode-switch')
const tab = (page: Page, name: string) => page.getByRole('tab', { name })
const pathOf = (page: Page) => new URL(page.url()).pathname

/** Waits for the indicator to read "Enregistré" (only once the whole queue has drained). */
async function waitSaved(page: Page) {
  await page
    .locator('#save-status')
    .getByRole('status')
    .filter({ hasText: 'Enregistré' })
    .waitFor({ timeout: 10_000 })
}

/** Polls the DB until `check` holds; the UI may show the row before the request lands. */
async function until(check: () => Promise<boolean>, timeout = 5000) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    if (await check()) return true
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  return check()
}

async function titleIs(id: number, title: string) {
  return until(async () => {
    const content = await CourseContent.findOrFail(id)
    return content.title === title
  }, 10_000)
}

async function rename(page: Page, key: string, title: string) {
  await page.locator(`#${key}-title`).click()
  await page.locator(`#${key}-title-input`).fill(title)
  await page.keyboard.press('Enter')
}

/** Rename « Contenu A » with its save held for 1.5 s, so the queue is still busy. */
async function renameWithPendingSave(page: Page, f: Fixture) {
  await page.route('**/contents/*', (r) => setTimeout(() => r.continue(), 1500))
  await rename(page, `c-${f.c1.id}`, 'Contenu A lent')
  await page
    .locator('#save-status')
    .getByRole('status')
    .filter({ hasText: 'Enregistrement…' })
    .waitFor()
}

test.group('Course page - editable in place (Phase 5.4)', (group) => {
  // The server runs in this process: reset the per-IP loginThrottle (5/min) between tests.
  group.each.setup(() => limiter.clear())
  group.each.teardown(async () => {
    if (!fixture) return
    await CourseEnrollment.query().where('course_id', fixture.course.id).delete()
    // Sections, contents and progress cascade with the course.
    await fixture.course.delete()
    fixture = null
  })

  test('learner lands on « Cours » with a read-only outline (EDITPAGE-01)', async ({
    visit,
    assert,
  }) => {
    const f = (fixture = await createFixture())
    await CourseContent.create({
      moduleId: f.s1.id,
      contentType: 'page',
      title: 'BROUILLON-SECRET',
      content: 'Corps',
      order: 3,
      isPublished: false,
    })
    await CourseModule.create({
      courseId: f.course.id,
      title: 'SECTION-SECRETE',
      order: 3,
      parentId: null,
      isPublished: false,
    })
    const student = await User.findByOrFail('email', 'student@edonis.test')
    await enrollUser(f.course, student)

    const page = await openCoursePage(visit, f, 'student@edonis.test')

    assert.equal(await tab(page, 'Cours').getAttribute('aria-selected'), 'true')
    const link = page.getByRole('link', { name: 'Contenu A', exact: true })
    assert.equal(
      await link.getAttribute('href'),
      `/courses/${f.course.id}/learn?content=${f.c1.id}`
    )
    const html = await page.content()
    assert.notInclude(html, 'BROUILLON-SECRET')
    assert.notInclude(html, 'SECTION-SECRETE')
    assert.equal(await page.locator('[data-row-key]').count(), 0)
    assert.equal(await page.getByRole('switch', { name: "Mode d'édition" }).count(), 0)
  })

  test('the active tab and expansion survive the toggle (EDITPAGE-03)', async ({
    visit,
    assert,
  }) => {
    const f = (fixture = await createFixture())
    const page = await openCoursePage(visit, f, 'teacher@edonis.test')
    const coursePath = `/courses/${f.course.id}`
    const contentA = page.getByRole('link', { name: 'Contenu A', exact: true })
    assert.equal(await editSwitch(page).getAttribute('aria-checked'), 'false')

    await page.getByRole('button', { name: 'Contenu de « S1 »' }).click()
    await contentA.waitFor({ state: 'detached' })

    await tab(page, 'Informations').click()
    await page.getByRole('tab', { name: 'Informations', selected: true }).waitFor()
    await editSwitch(page).click()
    await page.locator('#edit-mode-switch[aria-checked="true"]').waitFor()

    assert.equal(await tab(page, 'Informations').getAttribute('aria-selected'), 'true')
    // A1: the force-mounted « Cours » panel keeps the editor mounted, hidden by data-[state=inactive]:hidden.
    // Radix also renders the other inactive panels (empty, with the hidden attribute), so filter on the rows.
    const inactiveCourse = page
      .locator('[role=tabpanel][data-state=inactive]')
      .filter({ has: page.locator('[data-row-key]') })
    assert.equal(await inactiveCourse.count(), 1)
    assert.isFalse(await inactiveCourse.isVisible())
    assert.equal(
      await inactiveCourse.evaluate(
        (el) => el.ownerDocument.defaultView!.getComputedStyle(el).display
      ),
      'none'
    )
    assert.equal(pathOf(page), coursePath)

    await tab(page, 'Cours').click()
    await row(page, `s-${f.s1.id}`).waitFor()
    assert.isAbove(await page.locator('[data-row-key]').count(), 0)
    assert.equal(await row(page, `c-${f.c1.id}`).count(), 0)

    await editSwitch(page).click()
    await page.locator('#edit-mode-switch[aria-checked="false"]').waitFor()
    await page.locator('[data-row-key]').first().waitFor({ state: 'detached' })
    assert.equal(await tab(page, 'Cours').getAttribute('aria-selected'), 'true')
    assert.isTrue(
      await page.getByRole('button', { name: 'Contenu de « S1 »' }).isVisible(),
      'read outline is back'
    )
    assert.equal(await contentA.count(), 0)
    assert.equal(pathOf(page), coursePath)
  })

  test('switching tabs in edit mode keeps the save queue state (Pitfall 1)', async ({
    visit,
    assert,
  }) => {
    const f = (fixture = await createFixture())
    const page = await openInEditMode(visit, f)
    const key = `c-${f.c1.id}`
    const status = page.locator('#save-status').getByRole('status')

    await rename(page, key, 'Contenu A1')
    await waitSaved(page)
    assert.isTrue(await titleIs(f.c1.id, 'Contenu A1'))

    await tab(page, 'Informations').click()
    await page.getByRole('tab', { name: 'Informations', selected: true }).waitFor()
    await tab(page, 'Cours').click()
    await row(page, key).waitFor()

    await rename(page, key, 'Contenu A2')
    // The previous « Enregistré » may still show, so the DB is the source of truth here.
    assert.isTrue(await titleIs(f.c1.id, 'Contenu A2'))
    await waitSaved(page)
    assert.notInclude((await status.textContent()) ?? '', 'Erreur')
    assert.notInclude((await status.textContent()) ?? '', 'Conflit')
  })

  test('turning edit mode off with a pending save asks first - cancel keeps it on (5.3 CR-01)', async ({
    visit,
    assert,
  }) => {
    const f = (fixture = await createFixture())
    const page = await openInEditMode(visit, f)

    await renameWithPendingSave(page, f)
    const message = new Promise<string>((resolve) =>
      page.once('dialog', (d) => {
        resolve(d.message())
        void d.dismiss()
      })
    )
    await editSwitch(page).click()

    assert.equal(await message, LEAVE_PROMPT)
    await page.waitForTimeout(300)
    assert.equal(await editSwitch(page).getAttribute('aria-checked'), 'true')
    assert.isAbove(await page.locator('[data-row-key]').count(), 0)

    await waitSaved(page)
    assert.isTrue(await titleIs(f.c1.id, 'Contenu A lent'))
  })

  test('turning edit mode off with a pending save asks first - accept turns it off (5.3 CR-01)', async ({
    visit,
    assert,
  }) => {
    const f = (fixture = await createFixture())
    const page = await openInEditMode(visit, f)

    await renameWithPendingSave(page, f)
    const message = new Promise<string>((resolve) =>
      page.once('dialog', (d) => {
        resolve(d.message())
        void d.accept()
      })
    )
    await editSwitch(page).click()

    assert.equal(await message, LEAVE_PROMPT)
    await page.locator('#edit-mode-switch[aria-checked="false"]').waitFor()
    await page.locator('[data-row-key]').first().waitFor({ state: 'detached' })
    assert.equal(pathOf(page), `/courses/${f.course.id}`)
    // Pitfall 8: the read view may lag; only let the held save land before teardown.
    assert.isTrue(await titleIs(f.c1.id, 'Contenu A lent'))
  })
})
