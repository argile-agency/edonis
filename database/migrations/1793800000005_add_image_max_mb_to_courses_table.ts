import { BaseSchema } from '@adonisjs/lucid/schema'

// D-14: per-course image cap (Mo); null = platform cap, effective cap = min(course, platform).
export default class extends BaseSchema {
  protected tableName = 'courses'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('image_max_mb').unsigned().nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('image_max_mb')
    })
  }
}
