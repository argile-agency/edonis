import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { DateTime } from 'luxon'
import sanitizeHtml from 'sanitize-html'
import ContentFile from '#models/content_file'
import type CourseContent from '#models/course_content'
import { PAGE_IMAGE_SRC } from '../helpers/rich_html.js'

const IMG_SRC = new RegExp(PAGE_IMAGE_SRC.source.slice(1, -1), 'g')

/**
 * Attach on save (D-16, research Pattern 5 / Pitfall 3). Runs after
 * `sanitizeRich(html, 'page', 'save')`. An `<img>` is kept only when its URL names
 * `courseId` and its file is staged for, or attached in, this course; others are stripped
 * and reported « image non autorisée », otherwise the pivot would leak another course's
 * file. The page's file pivot is then synced to the kept images; detached ids are
 * re-staged so the 48 h purge still sees them.
 */
export async function syncPageImages(
  trx: TransactionClientContract,
  content: CourseContent,
  courseId: number,
  html: string,
  now: DateTime = DateTime.now()
): Promise<{ html: string; removed: string[] }> {
  if (content.contentType !== 'page') throw new Error('syncPageImages: content is not a page')

  // Collecting ids only; stripping goes through the parser below
  const candidates = new Set<number>()
  for (const m of html.matchAll(IMG_SRC)) {
    if (Number(m[1]) === courseId) candidates.add(Number(m[2]))
  }

  const allowed = new Set<number>()
  if (candidates.size > 0) {
    const ids = [...candidates]
    const staged = await trx
      .from('course_image_uploads')
      .where('course_id', courseId)
      .whereIn('content_file_id', ids)
      .select('content_file_id')
    for (const r of staged) allowed.add(Number(r.content_file_id))
    const attached = await ContentFile.query({ client: trx })
      .whereIn('id', ids)
      .whereHas('contents', (c) => c.whereHas('module', (m) => m.where('course_id', courseId)))
      .select('id')
    for (const f of attached) allowed.add(f.id)
  }

  const kept = new Set<number>()
  let stripped = false
  const out = sanitizeHtml(html, {
    allowedTags: false,
    allowedAttributes: false,
    // Input is sanitizeRich output: this pass only drops images, it does not re-filter
    allowVulnerableTags: true,
    exclusiveFilter: (frame) => {
      if (frame.tag !== 'img') return false
      const m = PAGE_IMAGE_SRC.exec(frame.attribs.src ?? '')
      const id = m ? Number(m[2]) : Number.NaN
      if (m && Number(m[1]) === courseId && allowed.has(id)) {
        kept.add(id)
        return false
      }
      stripped = true
      return true
    },
  })

  // Pages carry no other attachments, so a full sync is safe. A future cross-course copy
  // must rewrite /courses/{old}/images/ to the new course id (research Pattern 5).
  const before = await trx
    .from('content_content_files')
    .where('course_content_id', content.id)
    .select('content_file_id')
  const detached = before.map((r) => Number(r.content_file_id)).filter((id) => !kept.has(id))
  await content
    .related('files')
    .sync(
      Object.fromEntries(
        [...kept].map((id) => [id, { filename: `image-${id}.webp`, mime_type: 'image/webp' }])
      ),
      true,
      trx
    )

  if (detached.length > 0) {
    // Delete + insert instead of an upsert: portable across the three engines
    await trx
      .from('course_image_uploads')
      .where('course_id', courseId)
      .whereIn('content_file_id', detached)
      .delete()
    const createdAt = now.toFormat(trx.dialect.dateTimeFormat)
    await trx
      .table('course_image_uploads')
      .multiInsert(
        detached.map((id) => ({ course_id: courseId, content_file_id: id, created_at: createdAt }))
      )
  }

  return { html: out, removed: stripped ? ['image non autorisée'] : [] }
}
