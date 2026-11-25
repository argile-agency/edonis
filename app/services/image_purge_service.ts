import db from '@adonisjs/lucid/services/db'
import type { QueryClientContract } from '@adonisjs/lucid/types/database'
import { DateTime } from 'luxon'
import type FileStorageService from '#services/file_storage_service'
import TrashPurgeService from '#services/trash_purge_service'

/** Staged page images not attached to any content are purged after this delay (D-16). */
export const IMAGE_STAGING_HOURS = 48

/** Cutoff in the dialect's format: SQLite compares timestamps as strings. */
export function stagingCutoff(client: QueryClientContract, now: DateTime): string {
  return now.minus({ hours: IMAGE_STAGING_HOURS }).toFormat(client.dialect.dateTimeFormat)
}

const CHUNK = 100

/**
 * Nightly purge of page images (run by trash:purge). Deletes a content_files row only when
 * it has no pivot row, at least one staging row, and no staging row younger than 48 h.
 */
export default class ImagePurgeService {
  static async purgeOrphans(
    options: { now?: DateTime; dryRun?: boolean; storage?: FileStorageService } = {}
  ): Promise<{ fileIds: number[]; housekept: number }> {
    const now = options.now ?? DateTime.now()
    const trx = await db.transaction()
    let blobPaths: string[] = []
    let fileIds: number[] = []
    let housekept = 0
    try {
      const cutoff = stagingCutoff(trx, now)
      const pivot = (q: any) =>
        q
          .from('content_content_files')
          .whereColumn('content_content_files.content_file_id', 'content_files.id')
      const recent = (q: any) =>
        q
          .from('course_image_uploads')
          .whereColumn('course_image_uploads.content_file_id', 'content_files.id')
          .where('course_image_uploads.created_at', '>=', cutoff)
      const staged = (q: any) =>
        q
          .from('course_image_uploads')
          .whereColumn('course_image_uploads.content_file_id', 'content_files.id')

      const orphans: { id: number; storage_path: string }[] = await trx
        .from('content_files')
        .whereExists(staged)
        .whereNotExists(pivot)
        .whereNotExists(recent)
        .select('id', 'storage_path')

      const oldAttached = () =>
        trx
          .from('course_image_uploads')
          .where('created_at', '<', cutoff)
          .whereExists((q) =>
            q
              .from('content_content_files')
              .whereColumn(
                'content_content_files.content_file_id',
                'course_image_uploads.content_file_id'
              )
          )

      if (options.dryRun) {
        const row = await oldAttached().count('* as total').first()
        await trx.rollback()
        return {
          fileIds: orphans.map((o) => Number(o.id)).sort((a, b) => a - b),
          housekept: Number(row?.total ?? 0),
        }
      }

      const ids = orphans.map((o) => Number(o.id))
      for (let i = 0; i < ids.length; i += CHUNK) {
        const part = ids.slice(i, i + CHUNK)
        // Conditions repeated on the delete: an attach between select and delete keeps the row
        await trx
          .from('content_files')
          .whereIn('id', part)
          .whereNotExists(pivot)
          .whereNotExists(recent)
          .delete()
        await trx
          .from('course_image_uploads')
          .whereIn('content_file_id', part)
          .whereNotExists((q) =>
            q
              .from('content_files')
              .whereColumn('content_files.id', 'course_image_uploads.content_file_id')
          )
          .delete()
      }
      const survivors = new Set<number>()
      for (let i = 0; i < ids.length; i += CHUNK) {
        const rows = await trx
          .from('content_files')
          .whereIn('id', ids.slice(i, i + CHUNK))
          .select('id')
        for (const r of rows) survivors.add(Number(r.id))
      }
      const deleted = orphans.filter((o) => !survivors.has(Number(o.id)))
      fileIds = deleted.map((o) => Number(o.id)).sort((a, b) => a - b)
      blobPaths = deleted.map((o) => o.storage_path)

      housekept = Number(await oldAttached().delete())
      await trx.commit()
    } catch (error) {
      if (!trx.isCompleted) await trx.rollback()
      throw error
    }

    await TrashPurgeService.removeBlobs(blobPaths, options.storage)
    return { fileIds, housekept }
  }
}
