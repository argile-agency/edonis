import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import { normalize } from 'node:path'
import ContentFile from '#models/content_file'
import ContentFileAccessService from '#services/content_file_access_service'
import FileStorageService, { PATH_TRAVERSAL_REGEX } from '#services/file_storage_service'

export default class FilesController {
  /**
   * Download a content file by ID.
   * GET /files/:id/download
   *
   * Access rules: ContentFileAccessService.
   */
  async download({ params, response, auth, bouncer }: HttpContext) {
    const id = Number(params.id)
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Exception('File not found', { status: 404, code: 'E_FILE_NOT_FOUND' })
    }

    const file = await ContentFile.find(id)
    if (!file) {
      throw new Exception('File not found', { status: 404, code: 'E_FILE_NOT_FOUND' })
    }

    // The download name is the one attached to the content that grants access
    const filename = await new ContentFileAccessService().authorizedFilename(
      auth.user!,
      file,
      bouncer
    )
    if (filename === null) {
      // Thrown so the exception handler renders the 403 page for browsers
      throw new Exception('You do not have access to this file', {
        status: 403,
        code: 'E_FILE_ACCESS_DENIED',
      })
    }

    // Security: prevent path traversal. The regex is a fast reject; resolvePath
    // additionally guarantees the result stays inside the storage root.
    const normalizedPath = normalize(file.storagePath)
    const storage = new FileStorageService()
    const fullPath = PATH_TRAVERSAL_REGEX.test(normalizedPath)
      ? null
      : storage.resolvePath(file.storagePath)

    if (!fullPath) {
      return response.badRequest({ message: 'Invalid file path' })
    }

    response.header('X-Content-Type-Options', 'nosniff')
    return response.attachment(fullPath, filename, 'attachment', true, () => [
      'File not found',
      404,
    ])
  }
}
