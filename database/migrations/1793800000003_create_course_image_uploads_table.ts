import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * D-16: images uploaded into a course page editor but not yet attached to a
 * saved content. No user column: course-scoped teaching material only, so no
 * GDPR export or anonymisation change.
 */
export default class extends BaseSchema {
  protected tableName = 'course_image_uploads'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table
        .integer('course_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('courses')
        .onDelete('CASCADE')

      table
        .integer('content_file_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('content_files')
        .onDelete('CASCADE')

      table.timestamp('created_at').notNullable()

      table.primary(['course_id', 'content_file_id'])
      table.index(['content_file_id'])
      table.index(['created_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
