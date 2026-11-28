import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'
import type { ApiClient } from '@japa/api-client'
import CourseModule from '#models/course_module'
import type User from '#models/user'
import {
  createAssignment,
  createCourse,
  createSubmission,
  createUser,
  grantPermission,
} from '#tests/functional/helpers/factories'

/**
 * /evaluations (EVAL-01/02/03): submissions awaiting grading over the user's
 * gradable scope, counters over that whole scope (D-01), filters, sorts and
 * gradebook links. Every GET uses `.withInertia()` or `.redirects(0)`.
 */

interface Row {
  id: number
  submittedAt: string | null
  isLate: boolean
  student: { id: number; fullName: string | null; email: string }
  assignment: { id: number; title: string }
  course: { id: number; title: string; code: string }
}

interface Stats {
  total: number
  pending: number
  graded: number
}

const ZERO: Stats = { pending: 0, graded: 0, total: 0 }

async function list(
  client: ApiClient,
  user: User,
  qs: Record<string, string | number> = {}
): Promise<{ rows: Row[]; stats: Stats; total: number; props: Record<string, unknown> }> {
  const response = await client.get('/evaluations').qs(qs).withInertia().loginAs(user)
  response.assertStatus(200)
  response.assertInertiaComponent('evaluations/index')
  const props = response.inertiaProps as Record<string, any>
  return {
    rows: props.submissions.data as Row[],
    stats: props.stats as Stats,
    total: props.submissions.meta.total as number,
    props,
  }
}

async function listRows(
  client: ApiClient,
  user: User,
  qs: Record<string, string | number> = {}
): Promise<Row[]> {
  const { rows } = await list(client, user, qs)
  return rows
}

const rowIds = (rows: Row[]) => rows.map((r) => r.id).sort((a, b) => a - b)

async function trash(table: string, ids: number[], userId: number) {
  await db
    .from(table)
    .whereIn('id', ids)
    .update({
      deleted_at: DateTime.now().toFormat(db.connection().dialect.dateTimeFormat),
      deleted_batch: randomUUID(),
      deleted_by_id: userId,
    })
}

/** Course A owned by T1 with one `submitted` row. */
async function scopeFixture() {
  const t1 = await createUser({ roles: ['teacher'] })
  const student = await createUser({ roles: ['student'] })
  const courseA = await createCourse(t1)
  const assignmentA = await createAssignment(courseA)
  const submissionA = await createSubmission(assignmentA, student)
  return { t1, student, courseA, assignmentA, submissionA }
}

/** A1: 21 submitted, 2 graded, 1 returned, 1 draft; A2: 1 submitted. */
async function countersFixture() {
  const t1 = await createUser({ roles: ['teacher'] })
  const student = await createUser({ roles: ['student'] })
  const a1 = await createCourse(t1)
  const a2 = await createCourse(t1)
  const x1 = await createAssignment(a1)
  const x2 = await createAssignment(a2)
  const base = DateTime.now().minus({ days: 1 })
  const statuses = [
    ...Array<'submitted'>(21).fill('submitted'),
    'graded',
    'graded',
    'returned',
    'draft',
  ] as const
  for (const [i, status] of statuses.entries()) {
    await createSubmission(x1, student, {
      status,
      attemptNumber: i + 1,
      submittedAt: base.plus({ minutes: i }),
    })
  }
  await createSubmission(x2, student)
  return { t1, a1, a2, x1, x2 }
}

test.group('Evaluations - /evaluations', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('guest is redirected to login', async ({ client, route }) => {
    const response = await client.get(route('evaluations.index')).redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/login')
  })

  test('student gets the 403 page', async ({ client, route }) => {
    const student = await createUser({ roles: ['student'] })
    const response = await client.get(route('evaluations.index')).withInertia().loginAs(student)
    response.assertStatus(403)
    response.assertInertiaComponent('errors/forbidden')
  })

  test('manager with no course and no permission gets the 403 page', async ({ client, route }) => {
    const manager = await createUser({ roles: ['manager'] })
    const response = await client.get(route('evaluations.index')).withInertia().loginAs(manager)
    response.assertStatus(403)
    response.assertInertiaComponent('errors/forbidden')
  })

  test('teacher with only a view permission gets the 403 page', async ({ client, route }) => {
    const { courseA } = await scopeFixture()
    const viewer = await createUser({ roles: ['teacher'] })
    await grantPermission(courseA, viewer, 'view')
    const response = await client.get(route('evaluations.index')).withInertia().loginAs(viewer)
    response.assertStatus(403)
    response.assertInertiaComponent('errors/forbidden')
  })

  test('teacher with no course gets the 403 page', async ({ client, route }) => {
    const teacher = await createUser({ roles: ['teacher'] })
    const response = await client.get(route('evaluations.index')).withInertia().loginAs(teacher)
    response.assertStatus(403)
    response.assertInertiaComponent('errors/forbidden')
  })

  test('owner and edit/manage co-instructors see the row, another teacher does not', async ({
    client,
    assert,
  }) => {
    const { t1, courseA, submissionA } = await scopeFixture()
    const editor = await createUser({ roles: ['teacher'] })
    const manager = await createUser({ roles: ['teacher'] })
    await grantPermission(courseA, editor, 'edit')
    await grantPermission(courseA, manager, 'manage')
    const t2 = await createUser({ roles: ['teacher'] })
    await createCourse(t2)

    for (const u of [t1, editor, manager]) {
      const { rows } = await list(client, u)
      assert.include(rowIds(rows), submissionA.id)
    }
    const other = await list(client, t2)
    assert.notInclude(rowIds(other.rows), submissionA.id)
  })

  test('admin sees every course; managers are scoped like everyone else', async ({
    client,
    assert,
  }) => {
    const { courseA, submissionA } = await scopeFixture()
    const admin = await createUser({ roles: ['admin'] })
    const editManager = await createUser({ roles: ['manager'] })
    await grantPermission(courseA, editManager, 'edit')
    const ownerManager = await createUser({ roles: ['manager'] })
    const courseC = await createCourse(ownerManager)
    const submissionC = await createSubmission(
      await createAssignment(courseC),
      await createUser({ roles: ['student'] })
    )

    assert.include(rowIds(await listRows(client, admin)), submissionA.id)
    assert.include(rowIds(await listRows(client, editManager)), submissionA.id)
    const own = rowIds(await listRows(client, ownerManager))
    assert.include(own, submissionC.id)
    assert.notInclude(own, submissionA.id)
  })

  test('foreign course or assignment filters leak neither rows nor counters', async ({
    client,
    assert,
  }) => {
    const { courseA, assignmentA } = await scopeFixture()
    const t2 = await createUser({ roles: ['teacher'] })
    await createCourse(t2)

    const own = await list(client, t2)
    assert.deepEqual(own.stats, ZERO)

    const byCourse = await list(client, t2, { courseId: courseA.id })
    assert.lengthOf(byCourse.rows, 0)
    assert.deepEqual(byCourse.stats, own.stats)

    const byAssignment = await list(client, t2, { assignmentId: assignmentA.id })
    assert.lengthOf(byAssignment.rows, 0)
    assert.deepEqual(byAssignment.stats, own.stats)
  })

  test('drafts, graded, returned and unpublished submissions are not listed', async ({
    client,
    assert,
  }) => {
    const t1 = await createUser({ roles: ['teacher'] })
    const student = await createUser({ roles: ['student'] })
    const course = await createCourse(t1)
    const a = await createAssignment(course)
    const draft = await createSubmission(a, student, { status: 'draft', attemptNumber: 1 })
    const graded = await createSubmission(a, student, { status: 'graded', attemptNumber: 2 })
    const returned = await createSubmission(a, student, { status: 'returned', attemptNumber: 3 })
    const unpublished = await createAssignment(course, { isPublished: false })
    const hidden = await createSubmission(unpublished, student)

    const { rows, stats } = await list(client, t1)
    const listed = rowIds(rows)
    for (const s of [draft, graded, returned, hidden]) {
      assert.notInclude(listed, s.id)
    }
    assert.deepEqual(stats, { pending: 0, graded: 2, total: 2 })
  })

  test('counters cover the whole scope and the page is 20 rows, oldest first', async ({
    client,
    assert,
  }) => {
    const { t1 } = await countersFixture()

    const page1 = await list(client, t1)
    assert.lengthOf(page1.rows, 20)
    assert.deepEqual(page1.stats, { pending: 22, graded: 3, total: 25 })
    assert.equal(page1.stats.total, page1.stats.pending + page1.stats.graded)
    // Equal to stats.pending only because no filter is applied.
    assert.equal(page1.total, 22)

    const page2 = await list(client, t1, { page: 2 })
    assert.lengthOf(page2.rows, 2)
    assert.deepEqual(page2.stats, page1.stats)
  })

  test('course and assignment filters narrow the list but never the counters', async ({
    client,
    assert,
  }) => {
    const { t1, a2, x1 } = await countersFixture()
    const expected = { pending: 22, graded: 3, total: 25 }

    const byCourse = await list(client, t1, { courseId: a2.id })
    assert.lengthOf(byCourse.rows, 1)
    assert.equal(byCourse.total, 1)
    assert.deepEqual(byCourse.stats, expected)

    const byAssignment = await list(client, t1, { assignmentId: x1.id })
    assert.equal(byAssignment.total, 21)
    assert.deepEqual(byAssignment.stats, expected)
  })

  test('rows sort by date (asc by default, desc), student and assignment', async ({
    client,
    assert,
  }) => {
    const t1 = await createUser({ roles: ['teacher'] })
    const course = await createCourse(t1)
    const now = DateTime.now()
    const fixtures = [
      { name: 'Chloé', title: 'B devoir', days: 3 },
      { name: 'Alice', title: 'C devoir', days: 2 },
      { name: 'Bob', title: 'A devoir', days: 1 },
    ]
    for (const f of fixtures) {
      const student = await createUser({ roles: ['student'], fullName: f.name })
      const assignment = await createAssignment(course, { title: f.title })
      await createSubmission(assignment, student, { submittedAt: now.minus({ days: f.days }) })
    }
    const names = (rows: Row[]) => rows.map((r) => r.student.fullName)
    const titles = (rows: Row[]) => rows.map((r) => r.assignment.title)

    assert.deepEqual(names(await listRows(client, t1)), ['Chloé', 'Alice', 'Bob'])
    assert.deepEqual(names(await listRows(client, t1, { direction: 'desc' })), [
      'Bob',
      'Alice',
      'Chloé',
    ])
    assert.deepEqual(names(await listRows(client, t1, { sort: 'student' })), [
      'Alice',
      'Bob',
      'Chloé',
    ])
    assert.deepEqual(titles(await listRows(client, t1, { sort: 'assignment' })), [
      'A devoir',
      'B devoir',
      'C devoir',
    ])
  })

  test('empty filters are accepted, invalid ones are rejected', async ({
    client,
    route,
    assert,
  }) => {
    const { t1 } = await scopeFixture()

    const empty = await client
      .get(route('evaluations.index'))
      .qs({ courseId: '', assignmentId: '', sort: '', direction: '', page: '' })
      .withInertia()
      .loginAs(t1)
      .redirects(0)
    empty.assertStatus(200)

    const badSort = await client
      .get(route('evaluations.index'))
      .qs({ sort: 'bogus' })
      .withInertia()
      .loginAs(t1)
      .redirects(0)
    badSort.assertStatus(302)
    assert.isDefined(badSort.flashMessage('inputErrorsBag.sort'))

    const badCourse = await client
      .get(route('evaluations.index'))
      .qs({ courseId: 'abc' })
      .withInertia()
      .loginAs(t1)
      .redirects(0)
    badCourse.assertStatus(302)
    assert.isDefined(badCourse.flashMessage('inputErrorsBag.courseId'))
  })

  test('decimal and huge page and ids are rejected, never a 500', async ({
    client,
    route,
    assert,
  }) => {
    const { t1 } = await scopeFixture()
    const cases: [Record<string, string>, string][] = [
      [{ page: '1.5' }, 'page'],
      [{ page: '1e30' }, 'page'],
      [{ courseId: '1.5' }, 'courseId'],
      [{ courseId: '1e20' }, 'courseId'],
      [{ assignmentId: '2.5' }, 'assignmentId'],
      [{ assignmentId: '99999999999999' }, 'assignmentId'],
    ]

    for (const [qs, field] of cases) {
      const response = await client
        .get(route('evaluations.index'))
        .qs(qs)
        .withInertia()
        .loginAs(t1)
        .redirects(0)
      response.assertStatus(302)
      assert.isDefined(response.flashMessage(`inputErrorsBag.${field}`), field)
    }
  })

  test('rows are a DTO without PII or instructor data', async ({ client, assert }) => {
    const { t1, courseA, assignmentA } = await scopeFixture()
    const { rows, props } = await list(client, t1)

    const json = JSON.stringify(props.submissions)
    for (const key of ['phone', 'address', 'password', 'identificationNumber', 'instructor']) {
      assert.notInclude(json, key)
    }
    assert.lengthOf(rows, 1)
    const [row] = rows
    assert.equal(row.course.id, courseA.id)
    assert.equal(row.assignment.id, assignmentA.id)
    assert.isString(row.student.fullName)
    assert.isString(row.submittedAt)
    assert.isTrue(DateTime.fromISO(row.submittedAt!).isValid)
    assert.isBoolean(row.isLate)
  })

  test('submissions of a trashed section leave the list, counters and filters', async ({
    client,
    assert,
  }) => {
    const t1 = await createUser({ roles: ['teacher'] })
    const student = await createUser({ roles: ['student'] })
    const course = await createCourse(t1)
    const section = await CourseModule.create({
      courseId: course.id,
      title: 'Section',
      order: 1,
      isPublished: true,
    })
    const x = await createAssignment(course)
    x.moduleId = section.id
    await x.save()
    const y = await createAssignment(course)
    const sx = await createSubmission(x, student)
    const sy = await createSubmission(y, student)

    const before = await list(client, t1)
    assert.deepEqual(
      rowIds(before.rows),
      [sx.id, sy.id].sort((a, b) => a - b)
    )
    assert.equal(before.stats.pending, 2)

    await trash('course_modules', [section.id], t1.id)

    const after = await list(client, t1)
    assert.deepEqual(rowIds(after.rows), [sy.id])
    assert.deepEqual(after.stats, { pending: 1, graded: 0, total: 1 })
    const options = (after.props.assignments as { id: number }[]).map((a) => a.id)
    assert.notInclude(options, x.id)
    assert.include(options, y.id)
  })

  test('every row opens its course gradebook with the instructor view (EVAL-03)', async ({
    client,
    route,
    assert,
  }) => {
    const { t1, courseA, assignmentA } = await scopeFixture()
    const editor = await createUser({ roles: ['teacher'] })
    const coManager = await createUser({ roles: ['teacher'] })
    const editManager = await createUser({ roles: ['manager'] })
    await grantPermission(courseA, editor, 'edit')
    await grantPermission(courseA, coManager, 'manage')
    await grantPermission(courseA, editManager, 'edit')

    for (const u of [t1, editor, coManager, editManager]) {
      const { rows } = await list(client, u)
      assert.isNotEmpty(rows)
      for (const row of rows) {
        assert.equal(row.course.id, assignmentA.courseId)
        const gradebook = await client
          .get(route('grades.course', { id: row.course.id }))
          .withInertia()
          .loginAs(u)
        gradebook.assertStatus(200)
        assert.isTrue(gradebook.inertiaProps.isInstructor)
      }
    }
  })
})
