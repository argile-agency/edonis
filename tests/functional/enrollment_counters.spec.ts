import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import AuditLog from '#models/audit_log'
import Course from '#models/course'
import CourseEnrollment from '#models/course_enrollment'
import CourseEnrollmentMethod from '#models/course_enrollment_method'
import CourseGroup from '#models/course_group'
import CourseGroupMember from '#models/course_group_member'
import EnrollmentService from '#services/enrollment_service'
import CapacityReachedException from '#exceptions/capacity_reached_exception'
import AlreadyEnrolledException from '#exceptions/already_enrolled_exception'
import { isUniqueViolation } from '../../app/helpers/db_errors.js'
import {
  assertNotCsrfRejected,
  createCourse,
  createEnrollmentMethod,
  createGroup,
  createUser,
  ensureRole,
  enrollUser,
} from '#tests/functional/helpers/factories'

/**
 * Enrolment counter invariants (DEBT-06).
 *
 * Concurrency cannot be demonstrated here: the suite runs on one connection,
 * serially, inside a global transaction. The race safety comes from the
 * single conditional `UPDATE ... WHERE max IS NULL OR current < max` plus the
 * affected-row check. This suite proves the invariants that construction
 * relies on, including the raw affected-row value on each CI engine.
 */

async function countRows(table: string, column: string, id: number): Promise<number> {
  const row = await db.from(table).where(column, id).count('* as total').first()
  return Number(row?.total ?? 0)
}

async function enrolledCount(courseId: number): Promise<number> {
  const course = await Course.findOrFail(courseId)
  return Number(course.enrolledCount)
}

async function currentEnrollments(methodId: number): Promise<number> {
  const method = await CourseEnrollmentMethod.findOrFail(methodId)
  return Number(method.currentEnrollments)
}

async function currentMembers(groupId: number): Promise<number> {
  const groupRow = await CourseGroup.findOrFail(groupId)
  return Number(groupRow.currentMembers)
}

async function captureError(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn()
  } catch (error) {
    return error
  }
  return null
}

async function setAutoAssignGroup(method: CourseEnrollmentMethod, group: CourseGroup) {
  method.autoAssignGroupId = group.id
  await method.save()
}

function enrollVia(course: Course, method: CourseEnrollmentMethod, userId: number) {
  return EnrollmentService.enroll({
    courseId: course.id,
    userId,
    methodId: method.id,
    courseRole: 'student',
    enrolledBy: null,
    groupId: method.autoAssignGroupId,
    addedBy: null,
  })
}

test.group('EnrollmentService - counter invariants', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('parallel factories reuse one role row instead of racing to insert it', async ({
    assert,
  }) => {
    const roles = await Promise.all([ensureRole('student'), ensureRole('student')])
    assert.equal(roles[0].id, roles[1].id)
  })

  test('a full method refuses the next enrolment and no counter moves', async ({ assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const method = await createEnrollmentMethod(course, { maxEnrollments: 1 })
    const first = await createUser({ roles: ['student'] })
    const second = await createUser({ roles: ['student'] })

    await enrollVia(course, method, first.id)
    const error = await captureError(() => enrollVia(course, method, second.id))

    assert.instanceOf(error, CapacityReachedException)
    assert.equal(await currentEnrollments(method.id), 1)
    assert.equal(await enrolledCount(course.id), 1)
    assert.equal(await countRows('course_enrollments', 'course_id', course.id), 1)
  })

  test('the conditional increment reports raw affected rows (0 when full, 1 otherwise)', async ({
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const full = await createEnrollmentMethod(course, { maxEnrollments: 1 })
    const open = await createEnrollmentMethod(course, { maxEnrollments: 2 })
    await db.from('course_enrollment_methods').where('id', full.id).update({
      current_enrollments: 1,
    })

    const onFull = await db.transaction((trx) => EnrollmentService.tryIncrementMethod(trx, full.id))
    const onOpen = await db.transaction((trx) => EnrollmentService.tryIncrementMethod(trx, open.id))

    assert.strictEqual(onFull, 0)
    assert.strictEqual(onOpen, 1)
    assert.equal(await currentEnrollments(full.id), 1)
    assert.equal(await currentEnrollments(open.id), 1)
  })

  test('enrolling the same user twice raises AlreadyEnrolled and leaves counters unchanged', async ({
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const method = await createEnrollmentMethod(course, { maxEnrollments: null })
    const student = await createUser({ roles: ['student'] })

    await enrollVia(course, method, student.id)
    const error = await captureError(() => enrollVia(course, method, student.id))

    assert.instanceOf(error, AlreadyEnrolledException)
    assert.notInstanceOf(error, CapacityReachedException)
    assert.equal(await enrolledCount(course.id), 1)
    assert.equal(await currentEnrollments(method.id), 1)
    assert.equal(await countRows('course_enrollments', 'course_id', course.id), 1)
  })

  test('auto-assign skips a full group but still enrols the user', async ({ assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const groupRow = await createGroup(course, { maxMembers: 1 })
    const method = await createEnrollmentMethod(course, { maxEnrollments: null })
    await setAutoAssignGroup(method, groupRow)
    const first = await createUser({ roles: ['student'] })
    const second = await createUser({ roles: ['student'] })

    await enrollVia(course, method, first.id)
    await enrollVia(course, method, second.id)

    assert.equal(await currentMembers(groupRow.id), 1)
    assert.equal(await countRows('course_group_members', 'group_id', groupRow.id), 1)
    const members = await CourseGroupMember.query().where('group_id', groupRow.id)
    assert.deepEqual(
      members.map((member) => member.userId),
      [first.id]
    )
    assert.equal(await enrolledCount(course.id), 2)
    assert.equal(await currentEnrollments(method.id), 2)
  })

  test('re-enrolling after unenrol does not collide with the kept group membership', async ({
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const groupRow = await createGroup(course, { maxMembers: null })
    const method = await createEnrollmentMethod(course, { maxEnrollments: null })
    await setAutoAssignGroup(method, groupRow)
    const student = await createUser({ roles: ['student'] })

    const enrollment = await enrollVia(course, method, student.id)
    await EnrollmentService.unenroll(enrollment)
    const again = await enrollVia(course, method, student.id)

    assert.isNotNull(await CourseEnrollment.find(again.id))
    assert.equal(await enrolledCount(course.id), 1)
    assert.equal(await currentEnrollments(method.id), 1)
    assert.equal(await currentMembers(groupRow.id), 1)
    assert.equal(await countRows('course_group_members', 'group_id', groupRow.id), 1)
  })

  test('unenrol decrements both the course and the method counter', async ({ assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const method = await createEnrollmentMethod(course, { maxEnrollments: null })
    const students = await Promise.all([
      createUser({ roles: ['student'] }),
      createUser({ roles: ['student'] }),
      createUser({ roles: ['student'] }),
    ])

    const enrollments: CourseEnrollment[] = []
    for (const student of students) {
      enrollments.push(await enrollVia(course, method, student.id))
    }

    await EnrollmentService.unenroll(enrollments[0])

    assert.equal(await enrolledCount(course.id), 2)
    assert.equal(await currentEnrollments(method.id), 2)
    assert.equal(await countRows('course_enrollments', 'course_id', course.id), 2)
    assert.equal(await countRows('course_enrollments', 'enrollment_method_id', method.id), 2)
  })

  test('unenrol never drives a counter negative', async ({ assert }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const student = await createUser({ roles: ['student'] })
    const dangling = await enrollUser(course, student)

    assert.equal(await enrolledCount(course.id), 0)

    await EnrollmentService.unenroll(dangling)

    assert.equal(await enrolledCount(course.id), 0)
    assert.isNull(await CourseEnrollment.find(dangling.id))
  })

  test('recount reports drift on a dry run and repairs it with audit rows otherwise', async ({
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const groupRow = await createGroup(course, { maxMembers: null })
    const method = await createEnrollmentMethod(course, { maxEnrollments: null })
    await setAutoAssignGroup(method, groupRow)
    const first = await createUser({ roles: ['student'] })
    const second = await createUser({ roles: ['student'] })
    await enrollVia(course, method, first.id)
    await enrollVia(course, method, second.id)

    await db.from('courses').where('id', course.id).update({ enrolled_count: 35 })
    await db
      .from('course_enrollment_methods')
      .where('id', method.id)
      .update({ current_enrollments: 9 })
    await db.from('course_groups').where('id', groupRow.id).update({ current_members: 7 })

    const ours = (diff: { table: string; id: number }) =>
      (diff.table === 'courses' && diff.id === course.id) ||
      (diff.table === 'course_enrollment_methods' && diff.id === method.id) ||
      (diff.table === 'course_groups' && diff.id === groupRow.id)

    const auditRowsFor = async () => {
      const rows = await AuditLog.query().where('action', 'cli.enrollment.recount')
      return rows.filter((row) => ours({ table: row.resourceType, id: Number(row.resourceId) }))
    }

    // Dry run: report only
    const dryReport = await EnrollmentService.recount({ dryRun: true })
    const dryDiffs = dryReport.filter(ours)
    assert.lengthOf(dryDiffs, 3)
    assert.deepInclude(dryDiffs, {
      table: 'courses',
      id: course.id,
      column: 'enrolled_count',
      stored: 35,
      actual: 2,
    })
    assert.deepInclude(dryDiffs, {
      table: 'course_enrollment_methods',
      id: method.id,
      column: 'current_enrollments',
      stored: 9,
      actual: 2,
    })
    assert.deepInclude(dryDiffs, {
      table: 'course_groups',
      id: groupRow.id,
      column: 'current_members',
      stored: 7,
      actual: 2,
    })
    assert.equal(await enrolledCount(course.id), 35)
    assert.equal(await currentEnrollments(method.id), 9)
    assert.equal(await currentMembers(groupRow.id), 7)
    assert.lengthOf(await auditRowsFor(), 0)

    // Real run: repair and audit
    const report = await EnrollmentService.recount({ dryRun: false })
    const diffs = report.filter(ours)
    assert.lengthOf(diffs, 3)
    assert.equal(
      await enrolledCount(course.id),
      await countRows('course_enrollments', 'course_id', course.id)
    )
    assert.equal(
      await currentEnrollments(method.id),
      await countRows('course_enrollments', 'enrollment_method_id', method.id)
    )
    assert.equal(
      await currentMembers(groupRow.id),
      await countRows('course_group_members', 'group_id', groupRow.id)
    )

    const audits = await auditRowsFor()
    assert.lengthOf(audits, 3)
    for (const audit of audits) {
      assert.isNull(audit.userId)
    }
    const byTable = new Map(audits.map((audit) => [audit.resourceType, audit.metadata]))
    assert.deepEqual(byTable.get('courses'), { column: 'enrolled_count', stored: 35, actual: 2 })
    assert.deepEqual(byTable.get('course_enrollment_methods'), {
      column: 'current_enrollments',
      stored: 9,
      actual: 2,
    })
    assert.deepEqual(byTable.get('course_groups'), {
      column: 'current_members',
      stored: 7,
      actual: 2,
    })
  })

  test('isUniqueViolation recognises pg, mysql and sqlite codes', ({ assert }) => {
    assert.isTrue(isUniqueViolation({ code: '23505' }))
    assert.isTrue(isUniqueViolation({ code: 'ER_DUP_ENTRY' }))
    assert.isTrue(isUniqueViolation({ code: 'SQLITE_CONSTRAINT_UNIQUE' }))
    assert.isTrue(
      isUniqueViolation({ code: 'SQLITE_CONSTRAINT', message: 'UNIQUE constraint failed: x.y' })
    )
    assert.isFalse(isUniqueViolation({ code: '23503' }))
    assert.isFalse(isUniqueViolation(null))
  })
})

test.group('Enrollments - HTTP counters', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('self enrolment fills a max=1 method, then refuses with the capacity flash', async ({
    client,
    route,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner, { status: 'published', allowEnrollment: true })
    const method = await createEnrollmentMethod(course, { methodType: 'self', maxEnrollments: 1 })
    const first = await createUser({ roles: ['student'] })
    const second = await createUser({ roles: ['student'] })
    const url = route('enrollments.enroll-self', { id: course.id })

    const firstReq = client.post(url).withCsrfToken()
    const firstRes = await firstReq
      .json({ enrollmentMethodId: method.id })
      .loginAs(first)
      .redirects(0)

    firstRes.assertStatus(302)
    assertNotCsrfRejected(assert, firstRes)
    firstRes.assertHeader('location', route('courses.show', { id: course.id }))
    assert.equal(await enrolledCount(course.id), 1)
    assert.equal(await currentEnrollments(method.id), 1)

    const secondReq = client.post(url).withCsrfToken()
    const secondRes = await secondReq
      .json({ enrollmentMethodId: method.id })
      .loginAs(second)
      .redirects(0)

    secondRes.assertStatus(302)
    assert.equal(
      secondRes.flashMessage('error'),
      "Cette méthode d'inscription n'est plus disponible."
    )
    assert.isNull(
      await CourseEnrollment.query()
        .where('course_id', course.id)
        .where('user_id', second.id)
        .first()
    )
    assert.equal(await enrolledCount(course.id), 1)
    assert.equal(await currentEnrollments(method.id), 1)
  })

  test('self enrolling twice on an unlimited method shows the already-enrolled flash', async ({
    client,
    route,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner, { status: 'published', allowEnrollment: true })
    const method = await createEnrollmentMethod(course, {
      methodType: 'self',
      maxEnrollments: null,
    })
    const student = await createUser({ roles: ['student'] })
    const url = route('enrollments.enroll-self', { id: course.id })

    const firstReq = client.post(url).withCsrfToken()
    const firstRes = await firstReq
      .json({ enrollmentMethodId: method.id })
      .loginAs(student)
      .redirects(0)

    firstRes.assertStatus(302)
    assertNotCsrfRejected(assert, firstRes)
    firstRes.assertHeader('location', route('courses.show', { id: course.id }))
    assert.equal(await enrolledCount(course.id), 1)
    assert.equal(await currentEnrollments(method.id), 1)

    const againReq = client.post(url).withCsrfToken()
    const againRes = await againReq
      .json({ enrollmentMethodId: method.id })
      .loginAs(student)
      .redirects(0)

    againRes.assertStatus(302)
    assert.equal(againRes.flashMessage('error'), 'Vous êtes déjà inscrit à ce cours.')
    const rows = await CourseEnrollment.query()
      .where('course_id', course.id)
      .where('user_id', student.id)
    assert.lengthOf(rows, 1)
    assert.equal(await enrolledCount(course.id), 1)
    assert.equal(await currentEnrollments(method.id), 1)
  })

  test('manual enrolment counts only the new users and names the already-enrolled one', async ({
    client,
    route,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const a = await createUser({ roles: ['student'] })
    const b = await createUser({ roles: ['student'] })
    const already = await createUser({ roles: ['student'], fullName: 'Already Enrolled Student' })
    await EnrollmentService.enroll({
      courseId: course.id,
      userId: already.id,
      courseRole: 'student',
      enrolledBy: owner.id,
    })
    const before = await enrolledCount(course.id)

    const url = route('enrollments.enroll-manual', { id: course.id })
    const request = client.post(url).withCsrfToken()
    const response = await request
      .json({ userIds: [a.id, b.id, already.id] })
      .loginAs(owner)
      .redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(await enrolledCount(course.id), before + 2)
    assert.equal(
      await enrolledCount(course.id),
      await countRows('course_enrollments', 'course_id', course.id)
    )
    assert.include(response.flashMessage('warning'), 'Already Enrolled Student est déjà inscrit')
  })

  test('a student unenrolling decrements the course and method counters', async ({
    client,
    route,
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner, { status: 'published', allowEnrollment: true })
    const method = await createEnrollmentMethod(course, { methodType: 'self' })
    const student = await createUser({ roles: ['student'] })
    const other = await createUser({ roles: ['student'] })
    const enrollment = await enrollVia(course, method, student.id)
    await enrollVia(course, method, other.id)

    const url = route('enrollments.unenroll', { enrollmentId: enrollment.id })
    const request = client.delete(url).withCsrfToken()
    const response = await request.loginAs(student).redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.isNull(await CourseEnrollment.find(enrollment.id))
    assert.equal(await enrolledCount(course.id), 1)
    assert.equal(await currentEnrollments(method.id), 1)
  })
})

async function findEnrollment(courseId: number, userId: number) {
  return CourseEnrollment.query().where('course_id', courseId).where('user_id', userId).first()
}

test.group('Counters - mixed sequence (criterion 3)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  async function setup() {
    const admin = await createUser({ roles: ['admin'] })
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner, { status: 'published', allowEnrollment: true })
    const groupRow = await createGroup(course, { maxMembers: null })
    const method = await createEnrollmentMethod(course, {
      methodType: 'self',
      maxEnrollments: null,
    })
    await setAutoAssignGroup(method, groupRow)
    return { admin, course, groupRow, method }
  }

  test('counters equal COUNT(*) after enrol x3, unenrol x1 and removeParticipant x1', async ({
    client,
    route,
    assert,
  }) => {
    const { admin, course, groupRow, method } = await setup()
    const studentA = await createUser({ roles: ['student'] })
    const studentB = await createUser({ roles: ['student'] })
    const studentC = await createUser({ roles: ['student'] })
    const selfUrl = route('enrollments.enroll-self', { id: course.id })

    // enrol A and B through the self method (auto-assigned to the group)
    for (const student of [studentA, studentB]) {
      const req = client.post(selfUrl).withCsrfToken()
      const res = await req.json({ enrollmentMethodId: method.id }).loginAs(student).redirects(0)
      res.assertStatus(302)
      assertNotCsrfRejected(assert, res)
      assert.isNotNull(await findEnrollment(course.id, student.id))
    }

    // enrol C through the admin participants endpoint (no method)
    const addUrl = route('admin.courses.participants.add', { id: course.id })
    const addReq = client.post(addUrl).withCsrfToken()
    const addRes = await addReq.json({ userId: studentC.id }).loginAs(admin).redirects(0)
    addRes.assertStatus(302)
    assertNotCsrfRejected(assert, addRes)
    assert.equal(addRes.flashMessage('success'), 'Participant added successfully')
    assert.isNotNull(await findEnrollment(course.id, studentC.id))

    // unenrol A (self)
    const enrollmentA = await findEnrollment(course.id, studentA.id)
    const unenrollUrl = route('enrollments.unenroll', { enrollmentId: enrollmentA!.id })
    const unenrollReq = client.delete(unenrollUrl).withCsrfToken()
    const unenrollRes = await unenrollReq.loginAs(studentA).redirects(0)
    unenrollRes.assertStatus(302)
    assertNotCsrfRejected(assert, unenrollRes)
    assert.isNull(await findEnrollment(course.id, studentA.id))

    // admin removes B
    const enrollmentB = await findEnrollment(course.id, studentB.id)
    const removeUrl = route('admin.courses.participants.remove', {
      id: course.id,
      enrollmentId: enrollmentB!.id,
    })
    const removeReq = client.delete(removeUrl).withCsrfToken()
    const removeRes = await removeReq.loginAs(admin).redirects(0)
    removeRes.assertStatus(302)
    assertNotCsrfRejected(assert, removeRes)
    assert.equal(removeRes.flashMessage('success'), 'Participant removed successfully')
    assert.isNull(await findEnrollment(course.id, studentB.id))

    // the three counters equal COUNT(*) of their source rows
    const courseRows = await countRows('course_enrollments', 'course_id', course.id)
    const methodRows = await countRows('course_enrollments', 'enrollment_method_id', method.id)
    const memberRows = await countRows('course_group_members', 'group_id', groupRow.id)
    assert.equal(courseRows, 1)
    assert.equal(methodRows, 0)
    assert.equal(await enrolledCount(course.id), courseRows)
    assert.equal(await currentEnrollments(method.id), methodRows)
    assert.equal(await currentMembers(groupRow.id), memberRows)
  })

  test('adding an already-enrolled participant flashes an error instead of a 500', async ({
    client,
    route,
    assert,
  }) => {
    const { admin, course } = await setup()
    const student = await createUser({ roles: ['student'] })
    const addUrl = route('admin.courses.participants.add', { id: course.id })

    const firstReq = client.post(addUrl).withCsrfToken()
    const firstRes = await firstReq.json({ userId: student.id }).loginAs(admin).redirects(0)
    firstRes.assertStatus(302)
    assertNotCsrfRejected(assert, firstRes)
    assert.isNotNull(await findEnrollment(course.id, student.id))
    const before = await enrolledCount(course.id)
    assert.equal(before, 1)

    const againReq = client.post(addUrl).withCsrfToken()
    const againRes = await againReq.json({ userId: student.id }).loginAs(admin).redirects(0)
    againRes.assertStatus(302)
    assertNotCsrfRejected(assert, againRes)
    assert.equal(againRes.flashMessage('error'), 'Cet utilisateur est déjà inscrit à ce cours.')
    assert.equal(await enrolledCount(course.id), before)
    assert.equal(await countRows('course_enrollments', 'course_id', course.id), 1)
  })
})

test.group('EnrollmentService - AS5 group cleanup', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  async function joinGroup(groupRow: CourseGroup, userId: number) {
    const place = await db.transaction((trx) =>
      EnrollmentService.tryIncrementGroup(trx, groupRow.id)
    )
    if (Number(place) < 1) throw new Error('group is full')
    await CourseGroupMember.create({ groupId: groupRow.id, userId })
  }

  async function membership(groupId: number, userId: number) {
    return CourseGroupMember.query().where('group_id', groupId).where('user_id', userId).first()
  }

  test("unenrol removes the user's memberships in that course's groups only", async ({
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const courseX = await createCourse(owner)
    const courseY = await createCourse(owner)
    const g1 = await createGroup(courseX, { maxMembers: null })
    const g2 = await createGroup(courseX, { maxMembers: null })
    const h = await createGroup(courseY, { maxMembers: null })
    const student = await createUser({ roles: ['student'] })
    const classmate = await createUser({ roles: ['student'] })

    const enrollment = await EnrollmentService.enroll({
      courseId: courseX.id,
      userId: student.id,
      courseRole: 'student',
      enrolledBy: null,
    })
    await EnrollmentService.enroll({
      courseId: courseY.id,
      userId: student.id,
      courseRole: 'student',
      enrolledBy: null,
    })
    await joinGroup(g1, student.id)
    await joinGroup(g2, student.id)
    await joinGroup(g2, classmate.id)
    await joinGroup(h, student.id)
    assert.equal(await currentMembers(g1.id), 1)
    assert.equal(await currentMembers(g2.id), 2)

    await EnrollmentService.unenroll(enrollment)

    assert.isNull(await CourseEnrollment.find(enrollment.id))
    assert.isNull(await membership(g1.id, student.id))
    assert.isNull(await membership(g2.id, student.id))
    assert.equal(await currentMembers(g1.id), 0)
    assert.equal(await currentMembers(g2.id), 1)
    assert.isNotNull(await membership(g2.id, classmate.id))
    assert.equal(
      await currentMembers(g2.id),
      await countRows('course_group_members', 'group_id', g2.id)
    )

    // another course's group is untouched
    assert.isNotNull(await membership(h.id, student.id))
    assert.equal(await currentMembers(h.id), 1)
  })

  test('a second unenrol of the same enrolment does not decrement the groups again', async ({
    assert,
  }) => {
    const owner = await createUser({ roles: ['teacher'] })
    const course = await createCourse(owner)
    const groupRow = await createGroup(course, { maxMembers: null })
    const method = await createEnrollmentMethod(course, { maxEnrollments: null })
    await setAutoAssignGroup(method, groupRow)
    const student = await createUser({ roles: ['student'] })
    const other = await createUser({ roles: ['student'] })

    const enrollment = await enrollVia(course, method, student.id)
    await enrollVia(course, method, other.id)
    assert.equal(await currentMembers(groupRow.id), 2)

    await EnrollmentService.unenroll(enrollment)
    await EnrollmentService.unenroll(enrollment)

    assert.isNull(await membership(groupRow.id, student.id))
    assert.equal(await currentMembers(groupRow.id), 1)
    assert.equal(await countRows('course_group_members', 'group_id', groupRow.id), 1)
    assert.isNotNull(await membership(groupRow.id, other.id))
  })
})
