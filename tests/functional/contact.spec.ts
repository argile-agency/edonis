import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import limiter from '@adonisjs/limiter/services/main'
import ContactMessage from '#models/contact_message'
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

test.group('Contact form - POST /contact', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(async () => {
    // contactThrottle (5 per 10 min per IP) is shared across the process.
    await limiter.clear()
  })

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
