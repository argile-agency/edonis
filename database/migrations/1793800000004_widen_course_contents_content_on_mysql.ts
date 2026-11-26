import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * MySQL/MariaDB TEXT holds 64 KB, too small for a page body with inline
 * markup (research Pitfall 5): widen `course_contents.content` and
 * `description` (20 000 chars grow past 64 KB once escaped) to MEDIUMTEXT.
 * PostgreSQL text is unbounded and SQLite must never `.alter()` (table
 * rebuild cascades deletes), so both are no-ops there.
 *
 * The rollback is GUARDED: narrowing back to TEXT would truncate or reject
 * bodies over 65535 bytes (TEXT limit; LENGTH counts bytes on MySQL), so
 * `down()` refuses if any exist.
 */
export default class extends BaseSchema {
  protected tableName = 'course_contents'

  // 'mysql' covers MariaDB (same knex dialect)
  private isMysql() {
    return ['mysql', 'mysql2'].includes(this.db.dialect.name)
  }

  async up() {
    if (!this.isMysql()) return
    this.schema.raw(
      `ALTER TABLE ${this.tableName} MODIFY content MEDIUMTEXT NULL, MODIFY description MEDIUMTEXT NULL`
    )
  }

  async down() {
    if (!this.isMysql()) return

    this.defer(async (db) => {
      const row = await db
        .from(this.tableName)
        .whereRaw('LENGTH(content) > 65535 OR LENGTH(description) > 65535')
        .count('* as total')
        .first()
      const total = Number(row?.total ?? 0)
      if (total > 0) {
        throw new Error(
          'Refusing to roll back widen_course_contents_content_on_mysql: ' +
            `${total} course_contents row(s) hold a body or description larger than 65535 bytes; ` +
            'narrowing the columns to TEXT would truncate them.'
        )
      }
    })

    this.schema.raw(
      `ALTER TABLE ${this.tableName} MODIFY content TEXT NULL, MODIFY description TEXT NULL`
    )
  }
}
