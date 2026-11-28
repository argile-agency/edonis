import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'

/** Contact messages are kept this long, as stated on the privacy page. */
export const CONTACT_RETENTION_MONTHS = 12

/**
 * Nightly purge of contact messages older than the retention, guest or not (run by trash:purge).
 */
export default class ContactMessagePurgeService {
  static async purgeExpired(options: { now?: DateTime; dryRun?: boolean } = {}): Promise<number> {
    const client = db.connection()
    // Cutoff in the dialect's format: SQLite compares timestamps as strings
    const cutoff = (options.now ?? DateTime.now())
      .minus({ months: CONTACT_RETENTION_MONTHS })
      .toFormat(client.dialect.dateTimeFormat)
    const expired = () => client.from('contact_messages').where('created_at', '<', cutoff)

    if (options.dryRun) {
      const row = await expired().count('* as total').first()
      return Number(row?.total ?? 0)
    }
    return Number(await expired().delete())
  }
}
