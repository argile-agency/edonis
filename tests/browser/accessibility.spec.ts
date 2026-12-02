import { test } from '@japa/runner'
import type { Assert } from '@japa/assert'
import type { Page } from 'playwright'
import limiter from '@adonisjs/limiter/services/main'
import type { AxeBuilder } from '@axe-core/playwright'
import User from '#models/user'
import Course from '#models/course'
import CourseEnrollment from '#models/course_enrollment'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import { createCourse, enrollUser } from '#tests/functional/helpers/factories'
import { analyze } from '#tests/browser/helpers/axe'

/**
 * Accessibility tests using axe-core.
 * Checks critical and serious WCAG violations on key pages.
 */
async function loginAs(page: Page, email: string) {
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

async function assertNoSeriousViolations(page: Page, assert: Assert, state: string) {
  const results = await analyze(page)
  const critical = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious'
  )
  if (critical.length > 0) {
    console.log(
      `${state} a11y violations:`,
      critical.map((v) => `${v.id}: ${v.description} (${v.impact})`)
    )
  }
  assert.equal(critical.length, 0, `${state}: ${critical.length} critical/serious a11y violations`)
}

// Computed CSS `scale` of an element (theme-toggle Sun: `dark:scale-0`), read once transitions settle
async function scaleOf(page: Page, selector: string) {
  await page.waitForFunction("document.getAnimations().every((a) => a.playState !== 'running')")
  return page.evaluate(`getComputedStyle(document.querySelector('${selector}')).scale`)
}

test.group('Accessibility', (group) => {
  // The server runs in this process: reset the per-IP loginThrottle (5/min) between tests.
  group.each.setup(() => limiter.clear())

  test('login page has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/login')
    const results = await analyze(page)

    const critical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    )

    if (critical.length > 0) {
      console.log(
        'Login a11y violations:',
        critical.map((v) => `${v.id}: ${v.description} (${v.impact})`)
      )
    }

    assert.equal(critical.length, 0, `Found ${critical.length} critical/serious a11y violations`)
  })

  test('register page has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/register')
    const results = await analyze(page)

    const critical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    )

    if (critical.length > 0) {
      console.log(
        'Register a11y violations:',
        critical.map((v) => `${v.id}: ${v.description} (${v.impact})`)
      )
    }

    assert.equal(critical.length, 0, `Found ${critical.length} critical/serious a11y violations`)
  })

  test('login page in dark mode has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/login')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/login')
    await page.getByRole('heading', { name: 'Edonis LMS', level: 1 }).waitFor()
    assert.isTrue(await page.evaluate('document.documentElement.classList.contains("dark")'))

    await assertNoSeriousViolations(page, assert, 'Login dark')
  })

  test('register page in dark mode has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/register')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/register')
    await page.getByRole('heading', { name: 'Edonis LMS', level: 1 }).waitFor()
    assert.isTrue(await page.evaluate('document.documentElement.classList.contains("dark")'))

    await assertNoSeriousViolations(page, assert, 'Register dark')
  })

  test('dashboard has no critical a11y violations', async ({ visit, assert }) => {
    // Login first
    const page = await visit('/login')
    await page.locator('input[type="email"]').fill('admin@edonis.test')
    await page.locator('input[type="password"]').fill('password')
    await Promise.all([
      page.waitForURL('**/dashboard', { timeout: 5000 }),
      page.locator('button[type="submit"]').click(),
    ])

    const results = await analyze(page)

    const critical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    )

    if (critical.length > 0) {
      console.log(
        'Dashboard a11y violations:',
        critical.map((v) => `${v.id}: ${v.description} (${v.impact})`)
      )
    }

    assert.equal(critical.length, 0, `Found ${critical.length} critical/serious a11y violations`)
  })

  test('dashboard in dark mode has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/login')
    await page.locator('input[type="email"]').fill('admin@edonis.test')
    await page.locator('input[type="password"]').fill('password')
    await Promise.all([
      page.waitForURL('**/dashboard', { timeout: 5000 }),
      page.locator('button[type="submit"]').click(),
    ])
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.reload()
    await page.locator('h1:has-text("Bienvenue")').waitFor()
    assert.isTrue(await page.evaluate('document.documentElement.classList.contains("dark")'))
    await assertNoSeriousViolations(page, assert, 'Dashboard dark')
  })

  test('profile page has no critical a11y violations', async ({ visit, assert }) => {
    // Login first
    const page = await visit('/login')
    await page.locator('input[type="email"]').fill('admin@edonis.test')
    await page.locator('input[type="password"]').fill('password')
    await Promise.all([
      page.waitForURL('**/dashboard', { timeout: 5000 }),
      page.locator('button[type="submit"]').click(),
    ])

    await page.goto('/user/profile')
    await page.waitForLoadState('networkidle')

    const results = await analyze(page)

    const critical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    )

    if (critical.length > 0) {
      console.log(
        'Profile a11y violations:',
        critical.map((v) => `${v.id}: ${v.description} (${v.impact})`)
      )
    }

    assert.equal(critical.length, 0, `Found ${critical.length} critical/serious a11y violations`)
  })

  test('courses page has no critical a11y violations', async ({ visit, assert }) => {
    // Login first
    const page = await visit('/login')
    await page.locator('input[type="email"]').fill('admin@edonis.test')
    await page.locator('input[type="password"]').fill('password')
    await Promise.all([
      page.waitForURL('**/dashboard', { timeout: 5000 }),
      page.locator('button[type="submit"]').click(),
    ])

    await page.goto('/courses')
    await page.waitForLoadState('networkidle')

    const results = await analyze(page)

    const critical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    )

    if (critical.length > 0) {
      console.log(
        'Courses a11y violations:',
        critical.map((v) => `${v.id}: ${v.description} (${v.impact})`)
      )
    }

    assert.equal(critical.length, 0, `Found ${critical.length} critical/serious a11y violations`)
  })

  test('forbidden page has no critical a11y violations', async ({ visit, assert }) => {
    // Pick a seeded course the student neither owns nor is enrolled in
    const student = await User.findByOrFail('email', 'student@edonis.test')
    const enrollments = await CourseEnrollment.query().where('user_id', student.id)
    const enrolledIds = enrollments.map((enrollment) => enrollment.courseId)
    const forbiddenCourse = await Course.query()
      .whereNot('instructor_id', student.id)
      .whereNotIn('id', enrolledIds)
      .orderBy('id', 'asc')
      .first()

    if (!forbiddenCourse) {
      assert.fail(
        'No seeded course found that student@edonis.test neither owns nor is enrolled in. ' +
          'Run course_seeder and student_enrollment_seeder (node ace db:seed) first.'
      )
      return
    }

    // Login first
    const page = await visit('/login')
    await page.locator('input[type="email"]').fill('student@edonis.test')
    await page.locator('input[type="password"]').fill('password')
    await Promise.all([
      page.waitForURL('**/dashboard', { timeout: 5000 }),
      page.locator('button[type="submit"]').click(),
    ])

    await page.goto('/grades/courses/' + forbiddenCourse.id)
    await page.waitForLoadState('networkidle')

    const bodyText = await page.locator('body').innerText()
    assert.include(bodyText, '403')
    // Proves the Inertia errors/forbidden page rendered, not the Edge fallback
    assert.include(bodyText, 'Accès refusé')

    const results = await analyze(page)

    const critical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    )

    if (critical.length > 0) {
      console.log(
        'Forbidden page a11y violations:',
        critical.map((v) => `${v.id}: ${v.description} (${v.impact})`)
      )
    }

    assert.equal(critical.length, 0, `Found ${critical.length} critical/serious a11y violations`)
  })

  test('editable course page has no critical a11y violations (EDITPAGE-05)', async ({
    visit,
    assert,
  }) => {
    // Own fixture course (seeded users untouched); sections and contents cascade on delete.
    const teacher = await User.findByOrFail('email', 'teacher@edonis.test')
    const course = await createCourse(teacher)
    try {
      const section = await CourseModule.create({
        courseId: course.id,
        title: 'Section A11y',
        order: 1,
        isPublished: true,
      })
      await CourseModule.create({
        courseId: course.id,
        title: 'Section vide',
        order: 2,
        isPublished: true,
      })
      const content = await CourseContent.create({
        moduleId: section.id,
        contentType: 'page',
        title: 'Contenu A11y',
        content: 'Corps',
        order: 1,
        isPublished: true,
      })

      const page = await visit('/')
      await page.setViewportSize({ width: 1440, height: 900 })
      await loginAs(page, 'teacher@edonis.test')
      // GET /builder turns edit mode on and redirects to the course page.
      await page.goto(`/courses/${course.id}/builder`)
      await page.waitForURL(`**/courses/${course.id}`)
      await page.locator('[data-row-key]').first().waitFor()

      const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
      const check = (state: string, results: Awaited<ReturnType<AxeBuilder['analyze']>>) => {
        const critical = results.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious'
        )
        if (critical.length > 0) {
          console.log(
            `Course page (${state}) a11y violations:`,
            critical.map((v) => `${v.id}: ${v.description} (${v.impact})`)
          )
        }
        assert.equal(
          critical.length,
          0,
          `Course page (${state}): ${critical.length} critical/serious a11y violations`
        )
      }

      await page
        .locator(`[data-row-key="c-${content.id}"]`)
        .getByRole('button', { name: 'Détails', exact: true })
        .click()
      check('edit mode on, details panel open', await analyze(page, wcag))

      await page.getByRole('button', { name: 'Actions pour « Contenu A11y »' }).click()
      await page.getByRole('menuitem', { name: 'Déplacer vers…' }).waitFor()
      check('actions menu open', await analyze(page, wcag))

      await page.getByRole('menuitem', { name: 'Déplacer vers…' }).click()
      await page.getByRole('dialog').waitFor()
      check('move dialog open', await analyze(page, wcag))

      await page.keyboard.press('Escape')
      await page.getByRole('dialog').waitFor({ state: 'hidden' })
      await page.getByRole('checkbox', { name: 'Sélectionner « Contenu A11y »' }).click()
      await page.getByRole('checkbox', { name: 'Sélectionner « Section vide »' }).click()
      await page.getByRole('group', { name: 'Actions sur la sélection' }).waitFor()
      check('two rows selected with bulk bar', await analyze(page, wcag))

      // Nothing was saved, so turning the mode off raises no leave prompt.
      await page.locator('#edit-mode-switch').click()
      await page.locator('#edit-mode-switch[aria-checked="false"]').waitFor()
      await page.locator('[data-row-key]').first().waitFor({ state: 'detached' })
      check('edit mode off', await analyze(page, wcag))

      await page.getByRole('tab', { name: 'Informations' }).click()
      await page.getByRole('tab', { name: 'Informations', selected: true }).waitFor()
      check('Informations tab', await analyze(page, wcag))
    } finally {
      await course.delete()
    }
  })

  test('enrolled student course tab has no critical a11y violations (EDITPAGE-05)', async ({
    visit,
    assert,
  }) => {
    const teacher = await User.findByOrFail('email', 'teacher@edonis.test')
    const student = await User.findByOrFail('email', 'student@edonis.test')
    const course = await createCourse(teacher)
    try {
      const section = await CourseModule.create({
        courseId: course.id,
        title: 'Section A11y',
        order: 1,
        isPublished: true,
      })
      await CourseContent.create({
        moduleId: section.id,
        contentType: 'page',
        title: 'Contenu A11y',
        content: 'Corps',
        order: 1,
        isPublished: true,
      })
      await enrollUser(course, student)

      const page = await visit('/')
      await page.setViewportSize({ width: 1440, height: 900 })
      await loginAs(page, 'student@edonis.test')
      await page.goto(`/courses/${course.id}`)
      await page.getByRole('link', { name: 'Contenu A11y', exact: true }).waitFor()
      await assertNoSeriousViolations(page, assert, 'Student « Cours » tab')
    } finally {
      await CourseEnrollment.query().where('course_id', course.id).delete()
      await course.delete()
    }
  })

  test('admin settings page has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/login')
    await page.locator('input[type="email"]').fill('admin@edonis.test')
    await page.locator('input[type="password"]').fill('password')
    await Promise.all([
      page.waitForURL('**/dashboard', { timeout: 5000 }),
      page.locator('button[type="submit"]').click(),
    ])
    // Read-only: nothing is saved, so seeded allowRegistration stays true for other specs.
    await page.goto('/admin/settings')
    await page.waitForLoadState('networkidle')

    const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
    const check = (state: string, results: Awaited<ReturnType<AxeBuilder['analyze']>>) => {
      const critical = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      )
      if (critical.length > 0) {
        console.log(
          `Settings (${state}) a11y violations:`,
          critical.map((v) => `${v.id}: ${v.description} (${v.impact})`)
        )
      }
      assert.equal(
        critical.length,
        0,
        `Settings (${state}): ${critical.length} critical/serious a11y violations`
      )
    }

    check('Apparence', await analyze(page, wcag))

    await page.getByRole('tab', { name: "Page d'accueil" }).click()
    await page.getByRole('tab', { name: "Page d'accueil", selected: true }).waitFor()
    check("Page d'accueil", await analyze(page, wcag))

    await page.getByRole('tab', { name: 'Accès' }).click()
    await page.getByRole('tab', { name: 'Accès', selected: true }).waitFor()
    check('Accès', await analyze(page, wcag))

    await page.getByRole('tab', { name: 'Contact et support' }).click()
    await page.getByRole('tab', { name: 'Contact et support', selected: true }).waitFor()
    check('Contact et support', await analyze(page, wcag))

    await page.getByRole('tab', { name: 'Corbeille' }).click()
    await page.getByRole('tab', { name: 'Corbeille', selected: true }).waitFor()
    check('Corbeille', await analyze(page, wcag))
  })

  test('site administration hub has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/')
    await page.setViewportSize({ width: 1440, height: 900 })
    await loginAs(page, 'admin@edonis.test')
    await page.goto('/admin')
    await page.getByRole('heading', { name: 'Administration du site', level: 1 }).waitFor()

    await assertNoSeriousViolations(page, assert, 'Hub (Général)')
    for (const tab of ['Utilisateurs', 'Cours']) {
      await page.getByRole('tab', { name: tab }).click()
      await page.getByRole('tab', { name: tab, selected: true }).waitFor()
      await assertNoSeriousViolations(page, assert, `Hub (${tab})`)
    }
  })

  test('course page with the edit-mode switch has no critical a11y violations', async ({
    visit,
    assert,
  }) => {
    const teacher = await User.findByOrFail('email', 'teacher@edonis.test')
    const course = await createCourse(teacher)
    try {
      const page = await visit('/')
      await page.setViewportSize({ width: 1440, height: 900 })
      await loginAs(page, 'admin@edonis.test')
      await page.goto(`/courses/${course.id}`)
      await page.getByRole('switch', { name: "Mode d'édition" }).waitFor()
      await assertNoSeriousViolations(page, assert, 'Course page with switch')
    } finally {
      await course.delete()
    }
  })

  test('header with the search open has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/')
    await page.setViewportSize({ width: 1440, height: 900 })
    await loginAs(page, 'admin@edonis.test')
    await page.locator('header').getByRole('button', { name: 'Rechercher des cours' }).click()
    await page.locator('header').getByRole('searchbox', { name: 'Rechercher des cours' }).waitFor()
    await assertNoSeriousViolations(page, assert, 'Search open')
  })

  test('375px header panel on a course page has no critical a11y violations', async ({
    visit,
    assert,
  }) => {
    const teacher = await User.findByOrFail('email', 'teacher@edonis.test')
    const course = await createCourse(teacher)
    try {
      const page = await visit('/')
      await page.setViewportSize({ width: 375, height: 800 })
      await loginAs(page, 'admin@edonis.test')
      await page.goto(`/courses/${course.id}`)
      await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
      const panel = page.locator('#mobile-menu')
      await panel.getByRole('link', { name: 'Administration du site' }).waitFor()
      await panel.getByRole('switch', { name: "Mode d'édition" }).waitFor()
      await assertNoSeriousViolations(page, assert, 'Mobile panel open')
    } finally {
      await course.delete()
    }
  })

  test('evaluations page has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/')
    await loginAs(page, 'teacher@edonis.test')
    await page.goto('/evaluations')
    await page.getByRole('heading', { name: 'Évaluations à corriger', level: 1 }).waitFor()
    assert.include(await page.locator('body').innerText(), 'Devoir 1')

    await assertNoSeriousViolations(page, assert, 'Evaluations')
  })

  test('evaluations page in dark mode has no critical a11y violations', async ({
    visit,
    assert,
  }) => {
    const page = await visit('/')
    await loginAs(page, 'teacher@edonis.test')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/evaluations')
    await page.getByRole('heading', { name: 'Évaluations à corriger', level: 1 }).waitFor()
    assert.isTrue(await page.evaluate('document.documentElement.classList.contains("dark")'))

    await assertNoSeriousViolations(page, assert, 'Evaluations dark')
  })

  test('contact page has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/contact')
    await page.getByRole('heading', { name: 'Contactez-nous', level: 1 }).waitFor()

    await assertNoSeriousViolations(page, assert, 'Contact')
  })

  test('showcase page has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/showcase')
    await page.getByRole('heading', { name: "Le design system d'Edonis", level: 1 }).waitFor()

    await assertNoSeriousViolations(page, assert, 'Showcase')
  })

  test('course outline with sub-sections renders for a student', async ({ visit, assert }) => {
    const page = await visit('/')
    await loginAs(page, 'student@edonis.test')
    // Sub-sections used to crash the server render (children of a child are not preloaded)
    const response = await page.goto('/courses/1/outline')
    assert.equal(response?.status(), 200)
    await page.getByRole('heading', { level: 1 }).first().waitFor()

    await assertNoSeriousViolations(page, assert, 'Course outline')
  })

  test('showcase page in dark mode has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/showcase')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/showcase')
    await page.getByRole('heading', { name: "Le design system d'Edonis", level: 1 }).waitFor()
    assert.isTrue(await page.evaluate('document.documentElement.classList.contains("dark")'))

    await assertNoSeriousViolations(page, assert, 'Showcase dark')
  })

  // « Sombre » chosen on a light OS: only passes once dark: is bound to .dark (D-07)
  test('showcase in « Sombre » on a light OS binds dark: utilities', async ({ visit, assert }) => {
    const page = await visit('/showcase')
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await page.evaluate("localStorage.setItem('edonis-ui-theme', 'dark')")
    await page.goto('/showcase')
    await page.getByRole('heading', { name: "Le design system d'Edonis", level: 1 }).waitFor()
    await page.waitForFunction('document.documentElement.classList.contains("dark")')
    assert.equal(await scaleOf(page, 'header svg.lucide-sun'), '0')

    await assertNoSeriousViolations(page, assert, 'Showcase Sombre on light OS')
  })

  test('dashboard in « Sombre » on a light OS binds dark: utilities', async ({ visit, assert }) => {
    const page = await visit('/')
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await loginAs(page, 'admin@edonis.test')
    await page.evaluate("localStorage.setItem('edonis-ui-theme', 'dark')")
    await page.goto('/dashboard')
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await page.waitForFunction('document.documentElement.classList.contains("dark")')
    assert.equal(await scaleOf(page, 'header svg.lucide-sun'), '0')

    await assertNoSeriousViolations(page, assert, 'Dashboard Sombre on light OS')
  })

  // « Clair » chosen on a dark OS: dark: must stay off (D-07)
  test('showcase in « Clair » on a dark OS keeps dark: off', async ({ visit, assert }) => {
    const page = await visit('/showcase')
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
    await page.evaluate("localStorage.setItem('edonis-ui-theme', 'light')")
    await page.goto('/showcase')
    await page.getByRole('heading', { name: "Le design system d'Edonis", level: 1 }).waitFor()
    assert.isFalse(await page.evaluate('document.documentElement.classList.contains("dark")'))
    assert.equal(await scaleOf(page, 'header svg.lucide-sun'), '1')

    await assertNoSeriousViolations(page, assert, 'Showcase Clair on dark OS')
  })

  test('showcase shows the variants restored in 3.2', async ({ visit, assert }) => {
    const page = await visit('/showcase')
    await page.getByRole('heading', { name: "Le design system d'Edonis", level: 1 }).waitFor()
    // « Information » also names a colour swatch: look for it in the Badges section
    assert.isTrue(await page.locator('#badges').getByText('Information').isVisible())
    for (const text of [
      'Administrateur',
      'Gestionnaire',
      'Voir les détails',
      'Saisissez une adresse email valide.',
    ]) {
      assert.isTrue(await page.getByText(text, { exact: true }).first().isVisible(), text)
    }
  })

  test('showcase alerts: restored variants and focus after dismiss', async ({ visit, assert }) => {
    const page = await visit('/showcase')
    await page.getByRole('heading', { name: "Le design system d'Edonis", level: 1 }).waitFor()
    for (const text of ['Nouvelle version du cours', 'Échéance proche', 'Envoi impossible']) {
      assert.isTrue(
        await page.locator('#alertes').getByText(text, { exact: true }).isVisible(),
        text
      )
    }
    await page.locator('#alertes').getByRole('button', { name: 'Fermer le message' }).click()
    // Focus goes back to the main landmark instead of being lost with the removed button
    await page.waitForFunction('document.activeElement?.id === "main-content"')
    assert.equal(await page.evaluate('document.activeElement.id'), 'main-content')
  })

  test('courses page in dark mode has no critical a11y violations', async ({ visit, assert }) => {
    const page = await visit('/')
    await page.emulateMedia({ colorScheme: 'dark' })
    await loginAs(page, 'student@edonis.test')
    await page.goto('/courses')
    await page.getByRole('heading', { name: 'Cours', level: 1 }).waitFor()
    assert.isTrue(await page.evaluate('document.documentElement.classList.contains("dark")'))

    await assertNoSeriousViolations(page, assert, 'Courses dark')
  })

  test('student course page in dark mode has no critical a11y violations', async ({
    visit,
    assert,
  }) => {
    const page = await visit('/')
    await page.emulateMedia({ colorScheme: 'dark' })
    await loginAs(page, 'student@edonis.test')
    await page.goto('/courses/1')
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    assert.isTrue(await page.evaluate('document.documentElement.classList.contains("dark")'))

    await assertNoSeriousViolations(page, assert, 'Student course page dark')
  })
})
