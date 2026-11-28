import { test } from '@japa/runner'
import ace from '@adonisjs/core/services/ace'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import TrashPurge from '../../commands/trash_purge.js'
import ContactMessage from '#models/contact_message'
import ContactMessagePurgeService from '#services/contact_message_purge_service'
import { uniqueSuffix } from '#tests/functional/helpers/factories'

/** 12-month retention of contact messages, enforced by the nightly trash:purge (CR-01). */

const NOW = DateTime.now().startOf('second')
const fmt = (d: DateTime) => d.toFormat(db.connection().dialect.dateTimeFormat)

async function messageAt(at: DateTime) {
  const row = await ContactMessage.create({
    userId: null,
    name: 'Jeanne Visiteur',
    email: `old-${uniqueSuffix()}@example.com`,
    subject: 'Question',
    message: 'Bonjour, ceci est un message de test.',
    ipAddress: '127.0.0.1',
  })
  // autoCreate overrides createdAt on insert: backdate with a raw update
  await db
    .from('contact_messages')
    .where('id', row.id)
    .update({ created_at: fmt(at) })
  return row
}

const exists = async (id: number) => (await ContactMessage.find(id)) !== null

test.group('Contact messages | 12-month purge', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('a 13-month-old message is deleted, an 11-month-old one is kept', async ({ assert }) => {
    const old = await messageAt(NOW.minus({ months: 13 }))
    const recent = await messageAt(NOW.minus({ months: 11 }))

    assert.equal(await ContactMessagePurgeService.purgeExpired({ now: NOW }), 1)
    assert.isFalse(await exists(old.id))
    assert.isTrue(await exists(recent.id))
  })

  test('a dry run counts without deleting', async ({ assert }) => {
    const old = await messageAt(NOW.minus({ months: 13 }))

    assert.equal(await ContactMessagePurgeService.purgeExpired({ now: NOW, dryRun: true }), 1)
    assert.isTrue(await exists(old.id))
  })

  test('trash:purge runs the contact purge', async ({ assert }) => {
    const old = await messageAt(DateTime.now().minus({ months: 13 }))
    const recent = await messageAt(DateTime.now().minus({ months: 1 }))

    const command = await ace.create(TrashPurge, [])
    await command.exec()
    command.assertSucceeded()

    assert.isFalse(await exists(old.id))
    assert.isTrue(await exists(recent.id))
  })
})
