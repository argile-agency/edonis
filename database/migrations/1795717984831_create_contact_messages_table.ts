import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Messages sent through the public contact form (POST /contact).
 * `notified_at` null means the team has not (yet) been notified by e-mail.
 * Deliberately no tenant column: no table has one yet and nothing resolves a tenant.
 * Messages are kept 12 months (stated on the privacy page).
 */
export default class extends BaseSchema {
  protected tableName = 'contact_messages'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').primary()
      table
        .integer('user_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.string('name', 255).notNullable()
      table.string('email', 255).notNullable()
      table.string('subject', 255).notNullable()
      table.text('message').notNullable()
      table.string('ip_address', 45).nullable()
      table.timestamp('notified_at').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['user_id'], 'idx_contact_messages_user_id')
      table.index(['created_at'], 'idx_contact_messages_created_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
