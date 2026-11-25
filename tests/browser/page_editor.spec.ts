import { test } from '@japa/runner'
import limiter from '@adonisjs/limiter/services/main'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import type { Page } from 'playwright'
import User from '#models/user'
import type Course from '#models/course'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import { createCourse } from '#tests/functional/helpers/factories'

/**
 * In-place page editing on /learn (06-12, UI-SPEC S4): explicit save, Ctrl+S,
 * cleaning report from source mode, discard, leave guard and version conflict.
 */

const DESKTOP = { width: 1440, height: 900 }
const UNSAVED_PROMPT = 'Vous avez des modifications non enregistrées. Quitter sans enregistrer ?'

let course: Course | null = null

async function fixture() {
  const owner = await User.findByOrFail('email', 'teacher@edonis.test')
  course = await createCourse(owner, { title: `Éditeur de page ${Date.now()}` })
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
    content: '<p>Texte initial</p>',
    order: 1,
    isPublished: true,
  })
  return { course, content }
}

async function login(page: Page, email: string) {
  await page.goto('/login')
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill('password')
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 5000 }),
    page.locator('button[type="submit"]').click(),
  ])
  await page.reload()
}

/** Edit mode on (GET /builder), then the page on /learn with its editor mounted. */
async function openEditor(visit: (url: string) => Promise<Page>) {
  const f = await fixture()
  const page = await visit('/')
  await page.setViewportSize(DESKTOP)
  await login(page, 'teacher@edonis.test')
  await page.goto(`/courses/${f.course.id}/builder`)
  await page.waitForURL(`**/courses/${f.course.id}`)
  await page.goto(`/courses/${f.course.id}/learn?content=${f.content.id}`)
  await surface(page).waitFor()
  return { page, ...f }
}

const surface = (page: Page) => page.locator('#page-body[contenteditable="true"]')
const status = (page: Page) => page.locator('#page-save-status')
const saveButton = (page: Page) => page.getByRole('button', { name: 'Enregistrer', exact: true })

async function typeAtEnd(page: Page, text: string) {
  await surface(page).click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(text)
}

async function waitSaved(page: Page) {
  await status(page).filter({ hasText: 'Enregistré à' }).waitFor({ timeout: 10_000 })
}

async function storedContent(id: number) {
  const row = await CourseContent.findOrFail(id)
  return row.content ?? ''
}

test.group('Page editor on /learn (06-12)', (group) => {
  group.each.setup(() => limiter.clear())
  group.each.teardown(async () => {
    if (!course) return
    await course.delete()
    course = null
  })

  test('« Enregistrer » saves and a reload shows the text', async ({ visit, assert }) => {
    const { page, content } = await openEditor(visit)

    assert.isTrue(await saveButton(page).isDisabled())
    await typeAtEnd(page, ' ajouté')
    await status(page).filter({ hasText: 'Modifications non enregistrées' }).waitFor()
    await saveButton(page).click()
    await waitSaved(page)
    assert.isTrue(await saveButton(page).isDisabled())
    assert.include(await storedContent(content.id), 'Texte initial ajouté')

    await page.reload()
    await surface(page).getByText('Texte initial ajouté').waitFor()
  })

  test('Ctrl+S saves from the editor', async ({ visit, assert }) => {
    const { page, content } = await openEditor(visit)

    await typeAtEnd(page, ' clavier')
    await page.keyboard.press('Control+s')
    await waitSaved(page)
    assert.include(await storedContent(content.id), 'Texte initial clavier')
  })

  test('a source-mode save is cleaned and reported, and nothing runs', async ({
    visit,
    assert,
  }) => {
    const { page, content } = await openEditor(visit)

    await page.getByRole('button', { name: 'Source HTML' }).click()
    await page
      .locator('#page-body-source')
      .fill(
        '<p>ok</p><script>window.__xss=1</script><img src="x" onerror="window.__xss=2">' +
          '<a href="javascript:window.__xss=3">l</a>'
      )
    await saveButton(page).click()

    const report = page.getByRole('alert').filter({ hasText: "Contenu nettoyé à l'enregistrement" })
    await report.waitFor({ timeout: 10_000 })
    const text = await report.innerText()
    for (const label of ['balise script', 'attribut onerror', 'lien javascript:']) {
      assert.include(text, label)
    }
    assert.include(text, 'La version enregistrée est affichée.')
    // The textarea now shows the cleaned HTML (S6)
    assert.notInclude(await page.locator('#page-body-source').inputValue(), 'script')
    assert.equal(await page.evaluate('typeof window.__xss'), 'undefined')

    const stored = await storedContent(content.id)
    assert.notInclude(stored, '<script')
    assert.notInclude(stored, 'onerror')
    assert.notInclude(stored, 'javascript:')

    await report.getByRole('button', { name: 'Fermer le message' }).click()
    await report.waitFor({ state: 'detached' })
  })

  test('« Annuler les modifications » asks, then restores the saved text', async ({
    visit,
    assert,
  }) => {
    const { page } = await openEditor(visit)

    await typeAtEnd(page, ' à jeter')
    await page.getByRole('button', { name: 'Annuler les modifications' }).click()
    const dialog = page.getByRole('alertdialog')
    await dialog.getByText('Annuler les modifications ?').waitFor()
    await dialog.getByRole('button', { name: 'Annuler les modifications' }).click()
    await dialog.waitFor({ state: 'detached' })

    const restored = await surface(page).innerText()
    assert.equal(restored.trim(), 'Texte initial')
    assert.isTrue(await saveButton(page).isDisabled())
    // Focus goes back to the editor surface, not the now-disabled trigger
    await page.locator('#page-body:focus').waitFor({ timeout: 2000 })
  })

  test('turning edit mode off with unsaved edits asks - dismiss keeps it on', async ({
    visit,
    assert,
  }) => {
    const { page } = await openEditor(visit)

    await typeAtEnd(page, ' brouillon')
    const message = new Promise<string>((resolve) =>
      page.once('dialog', (d) => {
        resolve(d.message())
        void d.dismiss()
      })
    )
    await page.locator('#edit-mode-switch').click()

    assert.equal(await message, UNSAVED_PROMPT)
    await page.waitForTimeout(300)
    assert.equal(await page.locator('#edit-mode-switch').getAttribute('aria-checked'), 'true')
    assert.include(await surface(page).innerText(), 'brouillon')
  })

  test('a version conflict offers « Charger la dernière version »', async ({ visit, assert }) => {
    const { page, content } = await openEditor(visit)

    // The token is compared to the second: move it well away.
    await db
      .from('course_contents')
      .where('id', content.id)
      .update({
        content: '<p>Version serveur</p>',
        updated_at: DateTime.now()
          .plus({ hours: 1 })
          .toFormat(db.connection().dialect.dateTimeFormat),
      })

    await typeAtEnd(page, ' perdu')
    await saveButton(page).click()

    const conflict = page
      .getByRole('alert')
      .filter({ hasText: 'Cette page a été modifiée ailleurs' })
    await conflict.waitFor({ timeout: 10_000 })
    await status(page).filter({ hasText: 'Conflit de version' }).waitFor()
    assert.isTrue(await saveButton(page).isDisabled())

    await conflict.getByRole('button', { name: 'Charger la dernière version' }).click()
    await conflict.waitFor({ state: 'detached' })
    const latest = await surface(page).innerText()
    assert.equal(latest.trim(), 'Version serveur')

    // The new token is adopted: the next save goes through
    await typeAtEnd(page, ' suite')
    await saveButton(page).click()
    await waitSaved(page)
    assert.include(await storedContent(content.id), 'Version serveur suite')
  })
})
