import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import { createReadStream } from 'node:fs'
import { stat, unlink } from 'node:fs/promises'
import { extname, normalize } from 'node:path'
import ContentFile from '#models/content_file'
import Course from '#models/course'
import { imageMaxMb } from '../helpers/image_cap.js'
import AuditService from '#services/audit_service'
import ContentFileAccessService from '#services/content_file_access_service'
import FileStorageService, { PATH_TRAVERSAL_REGEX } from '#services/file_storage_service'
import PageImageService, { PageImageError } from '#services/page_image_service'

// svg passes this layer so the dialog can show the SVG-specific message after sharp's sniff
const UPLOAD_EXTNAMES = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg']

export default class PageImagesController {
  /**
   * Upload an image into a course page editor (D-12..D-16).
   * POST /courses/:id/images
   *
   * 200 { fileId, url, width, height, size } or
   * 422 { code: 'too_large', size, cap } | { code: 'type' | 'svg' | 'unreadable' }
   */
  async store(ctx: HttpContext) {
    const { params, request, response, bouncer } = ctx
    const course = await Course.findOrFail(params.id)
    await bouncer.with('CoursePolicy').authorize('edit', course)

    const cap = await imageMaxMb(course)
    const file = request.file('image', { size: `${cap}mb`, extnames: UPLOAD_EXTNAMES })

    try {
      if (!file || !file.tmpPath) {
        return response.unprocessableEntity({ code: 'unreadable' })
      }
      if (file.errors.some((error) => error.type === 'size')) {
        return response.unprocessableEntity({ code: 'too_large', size: file.size, cap })
      }
      if (file.errors.length > 0) {
        // Allowed name but contents sniffed as something else (or nothing): not an image
        const clientExt = extname(file.clientName).slice(1).toLowerCase()
        const code = UPLOAD_EXTNAMES.includes(clientExt) ? 'unreadable' : 'type'
        return response.unprocessableEntity({ code })
      }

      const image = await new PageImageService().storeForCourse(course, file.tmpPath)

      await AuditService.logFromContext(ctx, {
        action: 'page_image.upload',
        resourceType: 'course',
        resourceId: course.id,
        metadata: { courseId: course.id, fileId: image.fileId, size: image.size },
      })

      return response.ok(image)
    } catch (error) {
      if (error instanceof PageImageError) {
        return response.unprocessableEntity({ code: error.code })
      }
      throw error
    } finally {
      if (file?.tmpPath) await unlink(file.tmpPath).catch(() => {})
    }
  }

  /**
   * Serve a page image of a course.
   * GET /courses/:id/images/:fileId
   *
   * Access rules: ContentFileAccessService.canViewCourseImage.
   */
  async show({ params, response, auth, bouncer }: HttpContext) {
    const courseId = Number(params.id)
    const fileId = Number(params.fileId)
    if (!Number.isSafeInteger(fileId) || fileId <= 0) {
      throw new Exception('Image not found', { status: 404, code: 'E_FILE_NOT_FOUND' })
    }

    const course = await Course.find(courseId)
    const file = await ContentFile.find(fileId)
    if (!course || !file) {
      throw new Exception('Image not found', { status: 404, code: 'E_FILE_NOT_FOUND' })
    }

    const allowed = await new ContentFileAccessService().canViewCourseImage(
      auth.user!,
      course,
      file,
      bouncer
    )
    if (!allowed) {
      throw new Exception('You do not have access to this image', {
        status: 403,
        code: 'E_FILE_ACCESS_DENIED',
      })
    }

    // Same traversal guard as FilesController.download
    const normalizedPath = normalize(file.storagePath)
    const fullPath = PATH_TRAVERSAL_REGEX.test(normalizedPath)
      ? null
      : new FileStorageService().resolvePath(file.storagePath)
    if (!fullPath) {
      return response.badRequest({ message: 'Invalid file path' })
    }

    const stats = await stat(fullPath).catch(() => null)
    if (!stats?.isFile()) {
      throw new Exception('Image not found', { status: 404, code: 'E_FILE_NOT_FOUND' })
    }

    // stream(), not download(): download() derives the type from the extension, and a
    // deduplicated record may predate this upload with another one
    response.header('Content-Type', 'image/webp')
    response.header('Content-Length', stats.size)
    response.header('X-Content-Type-Options', 'nosniff')
    response.header('Cache-Control', 'private, max-age=86400')
    return response.stream(createReadStream(fullPath))
  }
}
