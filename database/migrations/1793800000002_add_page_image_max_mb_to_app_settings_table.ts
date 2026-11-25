import { BaseSchema } from '@adonisjs/lucid/schema'

// D-14/D-23: platform cap (Mo) for images added to course pages.
export default class extends BaseSchema {
  protected tableName = 'app_settings'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('page_image_max_mb').unsigned().notNullable().defaultTo(5)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('page_image_max_mb')
    })
  }
}
