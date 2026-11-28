import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import ContactMessage from '#models/contact_message'
import {
  assertNotCsrfRejected,
  createAssignment,
  createCourse,
  createSubmission,
  createUser,
  uniqueSuffix,
} from '#tests/functional/helpers/factories'

function createMessage(userId: number | null, email = `c-${uniqueSuffix()}@test.com`) {
  return ContactMessage.create({
    userId,
    name: 'Jean Dupont',
    email,
    subject: `Sujet ${uniqueSuffix()}`,
    message: 'Bonjour, ceci est un message de test.',
    ipAddress: '127.0.0.1',
  })
}

test.group('Account - GDPR export and deletion', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('export contains own submissions and contact messages, not guest ones', async ({
    client,
    route,
    assert,
  }) => {
    const teacher = await createUser({ roles: ['teacher'] })
    const student = await createUser({ roles: ['student'] })
    const assignment = await createAssignment(await createCourse(teacher))
    const submission = await createSubmission(assignment, student)
    const own = await createMessage(student.id)
    const guest = await createMessage(null)

    const req = client.post(route('user.account.export')).withCsrfToken()
    const response = await req.loginAs(student)
    response.assertStatus(200)
    const payload = JSON.parse(response.text())

    assert.lengthOf(payload.submissions, 1)
    assert.equal(payload.submissions[0].id, submission.id)
    assert.lengthOf(payload.contactMessages, 1)
    assert.equal(payload.contactMessages[0].subject, own.subject)
    assert.notInclude(JSON.stringify(payload), guest.subject)
  })

  test('export of a user with no submissions and no messages returns empty arrays', async ({
    client,
    route,
    assert,
  }) => {
    const user = await createUser({ roles: ['student'] })

    const req = client.post(route('user.account.export')).withCsrfToken()
    const response = await req.loginAs(user)
    response.assertStatus(200)
    const payload = JSON.parse(response.text())

    assert.deepEqual(payload.submissions, [])
    assert.deepEqual(payload.contactMessages, [])
  })

  test('account deletion removes own contact messages and keeps guest ones', async ({
    client,
    route,
    assert,
  }) => {
    const student = await createUser({ roles: ['student'] })
    await createMessage(student.id)
    const guest = await createMessage(null)

    const req = client.delete(route('user.account.delete')).withCsrfToken()
    const response = await req.loginAs(student).redirects(0).form({ password: 'password' })

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.lengthOf(await ContactMessage.query().where('user_id', student.id), 0)
    assert.isNotNull(await ContactMessage.find(guest.id))
  })

  test('account deletion also removes guest messages sent with the account e-mail', async ({
    client,
    route,
    assert,
  }) => {
    const student = await createUser({ roles: ['student'] })
    const sameAddress = await createMessage(null, student.email.toUpperCase())
    const other = await createMessage(null)

    const req = client.delete(route('user.account.delete')).withCsrfToken()
    const response = await req.loginAs(student).redirects(0).form({ password: 'password' })

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.isNull(await ContactMessage.find(sameAddress.id))
    assert.isNotNull(await ContactMessage.find(other.id))
  })

  test('export never includes guest messages sent with the account e-mail', async ({
    client,
    route,
    assert,
  }) => {
    const student = await createUser({ roles: ['student'] })
    const guest = await createMessage(null, student.email)

    const req = client.post(route('user.account.export')).withCsrfToken()
    const response = await req.loginAs(student)
    response.assertStatus(200)
    const payload = JSON.parse(response.text())

    assert.deepEqual(payload.contactMessages, [])
    assert.notInclude(JSON.stringify(payload), guest.subject)
  })
})
