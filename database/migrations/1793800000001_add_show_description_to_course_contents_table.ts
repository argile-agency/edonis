import { BaseSchema } from '@adonisjs/lucid/schema'

// D-06: whether a page shows its description above the body.
export default class extends BaseSchema {
  protected tableName = 'course_contents'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('show_description').notNullable().defaultTo(false)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('show_description')
    })
  }
}
