import { test } from '@japa/runner'
import { readFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import limiter from '@adonisjs/limiter/services/main'
import db from '@adonisjs/lucid/services/db'
import type { Page } from 'playwright'
import type { Assert } from '@japa/assert'
import User from '#models/user'
import type Course from '#models/course'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import { createCourse } from '#tests/functional/helpers/factories'

/**
 * Phase 6 end to end (06-13): stored-XSS render on seeded legacy HTML (SC6), the S8
 * contract round trip through the editor, the learner view of the seeded demo page,
 * toolbar, paste, video card, drafts and the chooser → form → /learn path.
 * Needs `node ace db:seed` (course_content_seeder demo and « Test de sécurité » pages).
 */

const DESKTOP = { width: 1440, height: 900 }

let course: Course | null = null

async function login(page: Page, email: string) {
  await page.goto('/login')
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill('password')
  await Promise.all([
    page.waitForURL('**/dashboard', { timeout: 5000 }),
    page.locator('button[type="submit"]').click(),
  ])
  // Drops the « Connexion réussie » toast
  await page.reload()
}

async function open(visit: (url: string) => Promise<Page>, email: string) {
  const page = await visit('/login')
  await page.setViewportSize(DESKTOP)
  await login(page, email)
  return page
}

/** A page seeded by course_content_seeder, with its course id. */
async function seeded(title: string) {
  const content = await CourseContent.query()
    .where('title', title)
    .where('content_type', 'page')
    .preload('module')
    .firstOrFail()
  return { content, courseId: content.module.courseId }
}

/** Throwaway teacher course with one section; deleted after each test. */
async function fixture(pages: Array<{ title: string; html?: string; published?: boolean }> = []) {
  const owner = await User.findByOrFail('email', 'teacher@edonis.test')
  course = await createCourse(owner, { title: `Contenu de page ${Date.now()}` })
  const section = await CourseModule.create({
    courseId: course.id,
    title: 'S1',
    order: 1,
    isPublished: true,
  })
  const contents = []
  for (const [i, p] of pages.entries()) {
    contents.push(
      await CourseContent.create({
        moduleId: section.id,
        contentType: 'page',
        title: p.title,
        content: p.html ?? '<p>Texte initial</p>',
        order: i + 1,
        isPublished: p.published ?? true,
      })
    )
  }
  return { course, section, contents }
}

async function storedContent(id: number) {
  const row = await CourseContent.findOrFail(id)
  return row.content ?? ''
}

const surface = (page: Page) => page.locator('#page-body[contenteditable="true"]')
/** Click a toolbar control and wait for the editor to take the focus back (it does so async). */
async function tool(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click()
  await page.locator('#page-body:focus').waitFor()
}

const saveButton = (page: Page) => page.getByRole('button', { name: 'Enregistrer', exact: true })

/** Edit mode on (GET /builder redirects with it on), then the page editor on /learn. */
async function openEditor(page: Page, courseId: number, contentId: number) {
  await page.goto(`/courses/${courseId}/builder`)
  await page.waitForURL(`**/courses/${courseId}`)
  await page.goto(`/courses/${courseId}/learn?content=${contentId}`)
  await surface(page).waitFor()
}

/** SC6 render half: nothing in the seeded raw HTML runs. */
async function assertNothingRuns(page: Page, assert: Assert, url: string) {
  const dialogs: string[] = []
  page.on('dialog', (d) => {
    dialogs.push(d.message())
    void d.dismiss()
  })
  await page.goto(url)
  await page.locator('.ed-content').getByText('Texte sûr').waitFor()
  // Leave time for a stray onerror to fire
  await page.waitForTimeout(500)
  assert.equal(await page.evaluate('typeof window.__xss'), 'undefined')
  assert.deepEqual(dialogs, [])
  assert.equal(await page.locator('.ed-content script, .ed-content [onerror]').count(), 0)
  assert.equal(await page.locator('.ed-content a[href^="javascript"]').count(), 0)
}

test.group('Page content end to end (06-13)', (group) => {
  group.each.setup(() => limiter.clear())
  group.each.teardown(async () => {
    if (!course) return
    await course.delete()
    course = null
  })

  test('the seeded XSS page runs nothing, in light and dark mode', async ({ visit, assert }) => {
    const { content, courseId } = await seeded('Test de sécurité')
    const url = `/courses/${courseId}/learn?content=${content.id}`
    // The fixture is stored raw, otherwise this test proves nothing
    assert.include(content.content ?? '', '<script>')

    const page = await open(visit, 'student@edonis.test')
    await assertNothingRuns(page, assert, url)

    await page.emulateMedia({ colorScheme: 'dark' })
    await assertNothingRuns(page, assert, url)
    assert.isTrue(await page.evaluate('document.documentElement.classList.contains("dark")'))
  })

  test('the contract fixture survives the editor and saves with nothing removed', async ({
    visit,
    assert,
  }) => {
    const { content, courseId } = await seeded('Bienvenue dans le cours')
    const before = await db
      .from('course_contents')
      .where('id', content.id)
      .select('content', 'updated_at')
      .firstOrFail()
    const imageUrl = /\/courses\/\d+\/images\/\d+/.exec(before.content)?.[0]
    assert.exists(imageUrl, 'the seeded demo page holds a platform image')
    const contract = await readFile(app.makePath('tests/fixtures/rich_html_contract.html'), 'utf8')
    const fixtureHtml = contract.replace('/courses/1/images/2', imageUrl!)

    try {
      const page = await open(visit, 'admin@edonis.test')
      await openEditor(page, courseId, content.id)

      const source = page.getByRole('button', { name: 'Source HTML' })
      await source.click()
      await page.locator('#page-body-source').fill(fixtureHtml)
      await source.click()
      await surface(page).getByText('Cellule fusionnée').waitFor()
      await source.click()
      await page.locator('#page-body-source').waitFor()

      const [response] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes(`/contents/${content.id}`) && r.request().method() === 'PUT'
        ),
        saveButton(page).click(),
      ])
      assert.equal(response.status(), 200)
      const body = await response.json()
      assert.deepEqual(body.removed, [])
      await page.locator('#page-save-status').filter({ hasText: 'Enregistré à' }).waitFor()
      assert.equal(await page.getByRole('alert').filter({ hasText: 'Contenu nettoyé' }).count(), 0)
      const stored = await storedContent(content.id)
      assert.include(stored, imageUrl!)
      assert.include(stored, 'ed-callout-tip')
      assert.include(stored, 'player.vimeo.com')
    } finally {
      await db
        .from('course_contents')
        .where('id', content.id)
        .update({ content: before.content, updated_at: before.updated_at })
    }
  })

  test('a learner sees the rendered demo page', async ({ visit, assert }) => {
    const { content, courseId } = await seeded('Bienvenue dans le cours')
    const page = await open(visit, 'student@edonis.test')
    await page.goto(`/courses/${courseId}/learn?content=${content.id}`)
    const body = page.locator('.ed-content')
    await body.locator('h2').first().waitFor()

    assert.isAbove(await body.locator('h3').count(), 0)
    assert.equal(await body.locator('.ed-table table').count(), 1)
    assert.equal(await body.locator('[role="note"]').count(), 4)
    assert.equal(await body.locator('.ed-color-danger').count(), 1)
    assert.equal(await body.locator('mark.ed-mark-success').count(), 1)
    assert.isAbove(await body.locator('pre[tabindex="0"]').count(), 0)
    assert.include(
      (await body.locator('.ed-video iframe').getAttribute('src')) ?? '',
      'youtube-nocookie.com'
    )

    // Images are lazy: scroll to it, then wait for real pixels
    await body.locator('img').scrollIntoViewIfNeeded()
    await page.waitForFunction(
      `(() => { const i = document.querySelector('.ed-content img'); return !!i && i.complete && i.naturalWidth > 0 })()`,
      undefined,
      { timeout: 10_000 }
    )
  })

  test('toolbar heading, bold, list and table are saved', async ({ visit, assert }) => {
    const { contents } = await fixture([{ title: 'Page outils' }])
    const page = await open(visit, 'teacher@edonis.test')
    await openEditor(page, course!.id, contents[0].id)

    await surface(page).click()
    await page.keyboard.press('Control+End')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Mon titre')
    await page.getByRole('button', { name: /^Style :/ }).click()
    await page.getByRole('menuitem', { name: 'Titre 2' }).click()
    await page.locator('#page-body:focus').waitFor()
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')

    await tool(page, 'Gras')
    await page.keyboard.type('fort')
    await tool(page, 'Gras')
    await page.keyboard.press('Enter')

    await tool(page, 'Liste à puces')
    await page.keyboard.type('élément')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')

    await page.getByRole('button', { name: 'Tableau', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Insérer un tableau' }).click()

    await saveButton(page).click()
    await page.locator('#page-save-status').filter({ hasText: 'Enregistré à' }).waitFor()
    const stored = await storedContent(contents[0].id)
    assert.include(stored, '<h2>Mon titre</h2>')
    assert.include(stored, '<strong>fort</strong>')
    assert.match(stored, /<ul><li><p>élément<\/p><\/li><\/ul>/)
    assert.include(stored, '<table>')
  })

  test('a Google Docs paste keeps structure and drops fonts and colours', async ({
    visit,
    assert,
  }) => {
    const { contents } = await fixture([{ title: 'Page collage' }])
    const page = await open(visit, 'teacher@edonis.test')
    await openEditor(page, course!.id, contents[0].id)

    const html =
      '<b style="font-weight:normal" id="docs-internal-guid-x"><h1 style="font-size:26pt">T</h1>' +
      '<ul><li><span style="color:#f00;font-family:Arial">a</span></li></ul></b>'
    // Replace the whole body: pasting into a non-empty paragraph merges the first block into it
    await surface(page).click()
    await page.keyboard.press('Control+a')
    await page.evaluate(`(() => {
      const dt = new DataTransfer()
      dt.setData('text/html', ${JSON.stringify(html)})
      dt.setData('text/plain', 'T a')
      const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
      // Firefox ignores \`clipboardData\` in the constructor: set it on the event instead
      Object.defineProperty(event, 'clipboardData', { value: dt })
      document.querySelector('#page-body').dispatchEvent(event)
    })()`)

    await surface(page).locator('h2', { hasText: 'T' }).waitFor()
    assert.equal(await surface(page).locator('ul > li', { hasText: 'a' }).count(), 1)
    assert.equal(await surface(page).locator('h1').count(), 0)
    const inner = await surface(page).innerHTML()
    assert.notInclude(inner, 'style=')
    assert.notInclude(inner, 'font-family')
    assert.notInclude(inner, 'docs-internal-guid')
  })

  test('a « Vidéo » with another host shows the external card', async ({ visit, assert }) => {
    const { section } = await fixture()
    const video = await CourseContent.create({
      moduleId: section.id,
      contentType: 'video',
      title: 'Vidéo externe',
      externalUrl: 'https://videos.example.org/cours.mp4',
      order: 1,
      isPublished: true,
    })
    const page = await open(visit, 'teacher@edonis.test')
    await page.goto(`/courses/${course!.id}/learn?content=${video.id}`)

    await page.getByText("Cette vidéo s'ouvre sur un autre site.").waitFor()
    assert.equal(await page.locator('iframe').count(), 0)
    assert.equal(
      await page.getByRole('link', { name: /Ouvrir la vidéo/ }).getAttribute('href'),
      'https://videos.example.org/cours.mp4'
    )
  })

  test('a draft shows « Brouillon » and no previous/next', async ({ visit, assert }) => {
    const { contents } = await fixture([
      { title: 'Avant' },
      { title: 'Page brouillon', published: false },
      { title: 'Après' },
    ])
    const page = await open(visit, 'teacher@edonis.test')

    await page.goto(`/courses/${course!.id}/learn?content=${contents[1].id}`)
    await page.locator('.ed-content').getByText('Texte initial').waitFor()
    assert.isTrue(await page.getByText('Brouillon', { exact: true }).first().isVisible())
    assert.equal(await page.getByRole('button', { name: 'Précédent' }).count(), 0)
    assert.equal(await page.getByRole('button', { name: 'Suivant' }).count(), 0)

    // A published page keeps its navigation
    await page.goto(`/courses/${course!.id}/learn?content=${contents[0].id}`)
    await page.getByRole('button', { name: 'Suivant' }).waitFor()
  })

  test('chooser → Page → form → « Enregistrer et afficher » lands on /learn', async ({
    visit,
    assert,
  }) => {
    const { section } = await fixture()
    const page = await open(visit, 'teacher@edonis.test')
    await page.goto(`/courses/${course!.id}/builder`)
    await page.waitForURL(`**/courses/${course!.id}`)

    await page
      .locator(`[data-row-key="s-${section.id}"]`)
      .getByRole('button', { name: 'Contenu', exact: true })
      .click()
    const chooser = page.getByRole('dialog', { name: 'Ajouter une activité ou ressource' })
    await chooser.getByText('Page', { exact: true }).click()
    await Promise.all([
      page.waitForURL(`**/courses/${course!.id}/pages/create?section=${section.id}`),
      chooser.getByRole('button', { name: 'Ajouter', exact: true }).click(),
    ])

    await page.locator('#page-title').fill('Page du parcours')
    await page.getByRole('textbox', { name: 'Contenu de la page' }).click()
    await page.keyboard.type('Corps de la page')
    await Promise.all([
      page.waitForURL(`**/courses/${course!.id}/learn?content=*`),
      page.getByRole('button', { name: 'Enregistrer et afficher' }).click(),
    ])
    await page.locator('.ed-content').getByText('Corps de la page').waitFor()
    const created = await CourseContent.query()
      .where('module_id', section.id)
      .where('title', 'Page du parcours')
      .firstOrFail()
    assert.include(page.url(), `content=${created.id}`)
  })
})
