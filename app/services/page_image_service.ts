import { mkdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { cuid } from '@adonisjs/core/helpers'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import type Course from '#models/course'
import FileStorageService from '#services/file_storage_service'

/** UI-SPEC S7 error codes shown by the image dialog */
export type PageImageErrorCode = 'svg' | 'unreadable' | 'type' | 'too_large'

export class PageImageError extends Error {
  constructor(readonly code: PageImageErrorCode) {
    super(`Page image rejected: ${code}`)
  }
}

const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif'])
const MAX_INPUT_PIXELS = 40_000_000
const MAX_FRAMES = 300
const MAX_SIDE = 2000

export interface ProcessedImage {
  outPath: string
  width: number
  height: number
  size: number
}

export interface StoredPageImage {
  fileId: number
  url: string
  width: number
  height: number
  size: number
}

/**
 * D-15/D-16: re-encode an uploaded image to WebP (≤ 2000 px, auto-oriented,
 * metadata stripped) and store it on the content file store, staged for the
 * course until a saved page attaches it.
 */
export default class PageImageService {
  constructor(private storage = new FileStorageService()) {}

  /**
   * Decode `tmpPath` with sharp and write a WebP into the app tmp dir. The
   * format comes from sharp's sniffing, never from the client's extension.
   */
  async process(tmpPath: string): Promise<ProcessedImage> {
    // Lazy: a broken native binary only fails uploads, not app boot
    const { default: sharp } = await import('sharp')
    const outDir = app.tmpPath('page-images')
    await mkdir(outDir, { recursive: true })
    const outPath = join(outDir, `${cuid()}.webp`)

    try {
      const image = sharp(tmpPath, {
        limitInputPixels: MAX_INPUT_PIXELS,
        animated: true,
        failOn: 'error',
        autoOrient: true,
      })
      const meta = await image.metadata()
      if (meta.format === 'svg') throw new PageImageError('svg')
      if (!meta.format || !ACCEPTED_FORMATS.has(meta.format)) {
        throw new PageImageError('unreadable')
      }
      if ((meta.pages ?? 1) > MAX_FRAMES) throw new PageImageError('unreadable')

      // No withMetadata/keepExif: sharp drops EXIF (incl. GPS) by default
      const info = await image
        .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80, effort: 4 })
        .toFile(outPath)

      return {
        outPath,
        width: info.width,
        // Animated output reports the stacked height; expose one frame's
        height: info.pageHeight ?? info.height,
        size: info.size,
      }
    } catch (error) {
      await unlink(outPath).catch(() => {})
      // Decode errors and the pixel limit surface here (often only at toFile)
      throw error instanceof PageImageError ? error : new PageImageError('unreadable')
    }
  }

  /**
   * Process, store (SHA-256 dedup) and stage the image for `course`.
   * Re-uploading staged bytes refreshes the staging timestamp.
   */
  async storeForCourse(course: Course, tmpPath: string): Promise<StoredPageImage> {
    const processed = await this.process(tmpPath)
    try {
      // storeLocalFile consumes the output file
      const record = await this.storage.storeLocalFile(processed.outPath, 'webp')
      const client = db.connection()
      const createdAt = DateTime.local().toFormat(client.dialect.dateTimeFormat)
      // Raw knex builder: Lucid's insert builder has no onConflict
      await client
        .knexQuery()
        .table('course_image_uploads')
        .insert({ course_id: course.id, content_file_id: record.id, created_at: createdAt })
        .onConflict(['course_id', 'content_file_id'])
        .merge(['created_at'])

      return {
        fileId: record.id,
        url: `/courses/${course.id}/images/${record.id}`,
        width: processed.width,
        height: processed.height,
        size: record.size,
      }
    } finally {
      await unlink(processed.outPath).catch(() => {})
    }
  }
}
