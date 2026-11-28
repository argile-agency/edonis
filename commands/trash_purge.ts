import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import ContactMessagePurgeService, {
  CONTACT_RETENTION_MONTHS,
} from '#services/contact_message_purge_service'
import ImagePurgeService from '#services/image_purge_service'
import TrashPurgeService from '#services/trash_purge_service'

/**
 * node ace trash:purge [--dry-run]
 *
 * Physically deletes trashed sections and contents older than the retention
 * setting, for every course. Meant for a nightly cron; opening a course's trash
 * page purges that course anyway (D-12). Each purged course is audited as
 * `course.trash.purge`. Then deletes page images left unattached for 48 h (D-16),
 * and contact messages older than 12 months (privacy page promise).
 */
export default class TrashPurge extends BaseCommand {
  static commandName = 'trash:purge'
  static description =
    'Purge expired trash items, unattached page images and contact messages older than 12 months'

  static options: CommandOptions = {
    startApp: true,
  }

  @flags.boolean({ description: 'Report what would be purged without deleting' })
  declare dryRun: boolean

  async run() {
    const dryRun = this.dryRun === true
    const reports = await TrashPurgeService.purgeExpired({ trigger: 'cli', dryRun })

    let failed = false
    for (const report of reports) {
      if (report.error) {
        failed = true
        this.logger.error(`course ${report.courseId}: ${report.error}`)
        continue
      }
      this.logger.info(
        `course ${report.courseId}: ${report.sectionIds.length} section(s), ${report.contentIds.length} content(s), ${report.fileIds.length} file(s)`
      )
    }

    try {
      const images = await ImagePurgeService.purgeOrphans({ dryRun })
      const n = images.fileIds.length
      this.logger.info(
        dryRun
          ? `${n} image(s) non rattachée(s) à supprimer (dry run, nothing deleted)`
          : `${n} image(s) non rattachée(s) supprimée(s)`
      )
    } catch (error) {
      failed = true
      this.logger.error(`images: ${error instanceof Error ? error.message : String(error)}`)
    }

    try {
      const n = await ContactMessagePurgeService.purgeExpired({ dryRun })
      this.logger.info(
        dryRun
          ? `${n} message(s) de contact de plus de ${CONTACT_RETENTION_MONTHS} mois à supprimer (dry run, nothing deleted)`
          : `${n} message(s) de contact de plus de ${CONTACT_RETENTION_MONTHS} mois supprimé(s)`
      )
    } catch (error) {
      failed = true
      this.logger.error(
        `contact messages: ${error instanceof Error ? error.message : String(error)}`
      )
    }

    if (failed) this.exitCode = 1
    const purged = reports.filter((report) => !report.error).length
    this.logger.success(
      dryRun
        ? `${purged} course(s) with expired items (dry run, nothing deleted)`
        : `${purged} course(s) purged`
    )
  }
}
