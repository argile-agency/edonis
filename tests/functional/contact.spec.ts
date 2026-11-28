import { test } from '@japa/runner'
import type { Group } from '@japa/runner/core'
import testUtils from '@adonisjs/core/services/test_utils'
import limiter from '@adonisjs/limiter/services/main'
import type { SendMailOptions } from 'nodemailer'
import AppSetting from '#models/app_setting'
import ContactMessage from '#models/contact_message'
import MailService from '#services/mail_service'
import { assertNotCsrfRejected, createUser } from '#tests/functional/helpers/factories'

const SUCCESS = 'Merci, votre message a bien été reçu. Nous vous répondrons rapidement.'

function validPayload() {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  return {
    name: 'Jeanne Visiteur',
    email: `visitor-${suffix}@example.com`,
    subject: `Question ${suffix}`,
    message: 'Bonjour, je voudrais en savoir plus sur la plateforme.',
  }
}

async function countMessages() {
  const rows = await ContactMessage.query().count('* as total')
  return Number(rows[0].$extras.total)
}

/**
 * No spec ever sends real mail (WR-05): every test starts with no transport. MailService statics
 * are process-wide, so both are snapshotted and restored, after pending background sends settle.
 */
function stubMail(group: Group) {
  let saved: { transport: typeof MailService.transport; from: typeof MailService.from }
  group.each.setup(() => {
    saved = { transport: MailService.transport, from: MailService.from }
    MailService.transport = null
    MailService.from = 'noreply@test.local'
  })
  group.each.teardown(async () => {
    // Background sends must finish inside the test's transaction, before the transport is restored
    await MailService.settle()
    MailService.transport = saved.transport
    MailService.from = saved.from
  })
}

test.group('Contact form - POST /contact', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(async () => {
    // contactThrottle (5 per 10 min per IP) is shared across the process.
    await limiter.clear()
  })
  stubMail(group)

  test('a guest submission is stored and flashed', async ({ client, route, assert }) => {
    const payload = validPayload()
    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req.form(payload).redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(response.flashMessage('success'), SUCCESS)

    const rows = await ContactMessage.query().where('email', payload.email)
    assert.lengthOf(rows, 1)
    assert.equal(rows[0].name, payload.name)
    assert.equal(rows[0].subject, payload.subject)
    assert.equal(rows[0].message, payload.message)
    assert.isNull(rows[0].userId)
    assert.isNull(rows[0].notifiedAt)
    assert.isNotEmpty(rows[0].ipAddress)
  })

  test('a logged-in submission records the user id', async ({ client, route, assert }) => {
    const user = await createUser({ roles: ['student'] })
    const payload = validPayload()
    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req.form(payload).loginAs(user).redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    const row = await ContactMessage.findByOrFail('email', payload.email)
    assert.equal(row.userId, user.id)
  })

  test('a submission without a CSRF token stores nothing', async ({ client, route, assert }) => {
    const req = client.post(route('contact.store'))
    const response = await req.form(validPayload()).redirects(0)

    response.assertStatus(302)
    assert.isDefined(response.flashMessage('errorsBag.E_BAD_CSRF_TOKEN'))
    assert.equal(await countMessages(), 0)
  })

  test('an invalid e-mail is rejected', async ({ client, route, assert }) => {
    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req.form({ ...validPayload(), email: 'not-an-email' }).redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.isDefined(response.flashMessage('inputErrorsBag.email'))
    assert.equal(await countMessages(), 0)
  })

  test('an empty message is rejected', async ({ client, route, assert }) => {
    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req.form({ ...validPayload(), message: '' }).redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.isDefined(response.flashMessage('inputErrorsBag.message'))
    assert.equal(await countMessages(), 0)
  })

  test('a subject with CR/LF is rejected', async ({ client, route, assert }) => {
    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req
      .form({ ...validPayload(), subject: 'Hello\r\nBcc: x@y.z' })
      .redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.isDefined(response.flashMessage('inputErrorsBag.subject'))
    assert.equal(await countMessages(), 0)
  })

  test('a filled honeypot gets the success flash and stores nothing', async ({
    client,
    route,
    assert,
  }) => {
    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req
      .form({ ...validPayload(), website: 'https://spam.example' })
      .redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(response.flashMessage('success'), SUCCESS)
    assert.equal(await countMessages(), 0)
  })

  test('the 6th POST from one IP within 10 minutes gets 429', async ({ client, route, assert }) => {
    for (let i = 0; i < 5; i++) {
      const req = client.post(route('contact.store')).withCsrfToken()
      const response = await req.form(validPayload()).redirects(0)
      response.assertStatus(302)
      assertNotCsrfRejected(assert, response)
    }

    const req = client.post(route('contact.store')).withCsrfToken()
    const blocked = await req.form(validPayload()).redirects(0)
    // The limiter error is self-handling: plain-text 429, not the Inertia status page.
    blocked.assertStatus(429)
    blocked.assertHeader('retry-after', '900')

    assert.equal(await countMessages(), 5)
  })
})

test.group('Contact form - notification', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(async () => {
    await limiter.clear()
  })

  // Registered before stubMail: teardowns run in order, so a held send is released before settle()
  let release: (() => void) | undefined
  group.each.teardown(() => release?.())
  stubMail(group)

  function recordingTransport() {
    const sent: SendMailOptions[] = []
    MailService.transport = {
      async sendMail(message) {
        sent.push(message)
        return {}
      },
    }
    MailService.from = 'noreply@test.local'
    return sent
  }

  test('a stored message notifies the configured address', async ({ client, route, assert }) => {
    await AppSetting.create({ contactEmail: 'support@test.local', isActive: true })
    const sent = recordingTransport()
    const payload = validPayload()

    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req.form(payload).redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(response.flashMessage('success'), SUCCESS)
    await MailService.settle()
    assert.lengthOf(sent, 1)
    assert.equal(sent[0].to, 'support@test.local')
    assert.equal(sent[0].replyTo, payload.email)
    assert.equal(sent[0].from, 'noreply@test.local')
    assert.include(String(sent[0].subject), payload.subject)
    const row = await ContactMessage.findByOrFail('email', payload.email)
    assert.isNotNull(row.notifiedAt)
  })

  test('a failed send keeps the row and still shows success', async ({ client, route, assert }) => {
    await AppSetting.create({ contactEmail: 'support@test.local', isActive: true })
    MailService.transport = {
      async sendMail() {
        throw new Error('SMTP down')
      },
    }
    MailService.from = 'noreply@test.local'
    const payload = validPayload()

    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req.form(payload).redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(response.flashMessage('success'), SUCCESS)
    await MailService.settle()
    const row = await ContactMessage.findByOrFail('email', payload.email)
    assert.isNull(row.notifiedAt)
  })

  test('the response does not wait for a slow SMTP send', async ({ client, route, assert }) => {
    await AppSetting.create({ contactEmail: 'support@test.local', isActive: true })
    const gate = new Promise<void>((resolve) => (release = resolve))
    let started = false
    MailService.transport = {
      async sendMail() {
        started = true
        await gate
        return {}
      },
    }
    MailService.from = 'noreply@test.local'
    const payload = validPayload()

    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req.form(payload).redirects(0)

    response.assertStatus(302)
    assert.equal(response.flashMessage('success'), SUCCESS)
    assert.isTrue(started)
    const pending = await ContactMessage.findByOrFail('email', payload.email)
    assert.isNull(pending.notifiedAt)

    release!()
    await MailService.settle()
    await pending.refresh()
    assert.isNotNull(pending.notifiedAt)
  })

  test('no transport configured keeps the row unnotified', async ({ client, route, assert }) => {
    await AppSetting.create({ contactEmail: 'support@test.local', isActive: true })
    MailService.transport = null
    MailService.from = 'noreply@test.local'
    const payload = validPayload()

    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req.form(payload).redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(response.flashMessage('success'), SUCCESS)
    const row = await ContactMessage.findByOrFail('email', payload.email)
    assert.isNull(row.notifiedAt)
  })

  test('no recipient setting sends nothing', async ({ client, route, assert }) => {
    const sent = recordingTransport()
    const payload = validPayload()

    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req.form(payload).redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.equal(response.flashMessage('success'), SUCCESS)
    assert.lengthOf(sent, 0)
    const row = await ContactMessage.findByOrFail('email', payload.email)
    assert.isNull(row.notifiedAt)
  })

  test('a filled honeypot sends nothing', async ({ client, route, assert }) => {
    await AppSetting.create({ contactEmail: 'support@test.local', isActive: true })
    const sent = recordingTransport()

    const req = client.post(route('contact.store')).withCsrfToken()
    const response = await req
      .form({ ...validPayload(), website: 'https://spam.example' })
      .redirects(0)

    response.assertStatus(302)
    assertNotCsrfRejected(assert, response)
    assert.lengthOf(sent, 0)
    assert.equal(await countMessages(), 0)
  })
})
