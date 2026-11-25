import { sendJson, xsrfToken } from './builder_save_queue'

export type UploadResult =
  | { ok: true; fileId: number; url: string; width: number; height: number; size: number }
  | {
      ok: false
      code:
        | 'too_large'
        | 'type'
        | 'svg'
        | 'unreadable'
        | 'failed'
        | 'session'
        // Import from an address only
        | 'invalid'
        | 'ssrf'
        | 'timeout'
        | 'not_image'
        | 'http'
      /** http: remote status, absent when the site was unreachable */
      status?: number
      /** too_large: bytes */
      size?: number
      /** too_large: Mo */
      cap?: number
    }

const SERVER_CODES = ['too_large', 'type', 'svg', 'unreadable']

/**
 * POST /courses/:id/images with upload progress (fetch has none, research Pattern 4).
 * XHR follows redirects, so a Shield CSRF 302 is detected by its landing URL or a
 * non-JSON body and reported as `session`, never treated as success (T-06-28).
 */
export function uploadImage(
  courseId: number,
  file: File,
  onProgress: (percent: number) => void,
  signal?: AbortSignal
): Promise<UploadResult> {
  const path = `/courses/${courseId}/images`
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', path)
    xhr.setRequestHeader('X-XSRF-TOKEN', xsrfToken())
    xhr.setRequestHeader('Accept', 'application/json')
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest')
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onerror = () => resolve({ ok: false, code: 'failed' })
    xhr.onabort = () => resolve({ ok: false, code: 'failed' })
    xhr.onload = () => {
      // Body limit of the bodyparser, above any course cap.
      if (xhr.status === 413) return resolve({ ok: false, code: 'too_large', size: file.size })
      const redirected = !!xhr.responseURL && new URL(xhr.responseURL).pathname !== path
      const isJson = (xhr.getResponseHeader('content-type') ?? '').includes('application/json')
      if (redirected || !isJson) return resolve({ ok: false, code: 'session' })
      let data: any
      try {
        data = JSON.parse(xhr.responseText)
      } catch {
        return resolve({ ok: false, code: 'failed' })
      }
      if (xhr.status === 200 && typeof data?.url === 'string') return resolve({ ok: true, ...data })
      if (xhr.status === 422 && SERVER_CODES.includes(data?.code)) {
        return resolve({ ok: false, code: data.code, size: data.size, cap: data.cap })
      }
      resolve({ ok: false, code: 'failed' })
    }
    signal?.addEventListener('abort', () => xhr.abort())
    const body = new FormData()
    body.append('image', file)
    xhr.send(body)
  })
}

const IMPORT_CODES = ['too_large', 'svg', 'invalid', 'ssrf', 'timeout', 'not_image', 'http']

/** POST /courses/:id/images/import: the server copies the image (D-12). */
export async function importImage(courseId: number, url: string): Promise<UploadResult> {
  try {
    const data = await sendJson<Omit<Extract<UploadResult, { ok: true }>, 'ok'>>(
      'POST',
      `/courses/${courseId}/images/import`,
      { url }
    )
    return { ok: true, ...data }
  } catch (error: any) {
    if (error?.kind === 'session') return { ok: false, code: 'session' }
    const body = error?.body
    if (error?.status === 422 && IMPORT_CODES.includes(body?.code)) {
      return { ok: false, code: body.code, size: body.size, cap: body.cap, status: body.status }
    }
    return { ok: false, code: 'failed' }
  }
}

const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/** French size: « 7,2 Mo », « 184 Ko » (1 Mo = 1024 Ko, like the server cap). */
export function formatMo(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} Ko`
    : `${number.format(bytes / (1024 * 1024))} Mo`
}

/** A cap in Mo: « 5 Mo », « 2,5 Mo ». */
export const formatCap = (mb: number) => `${number.format(mb)} Mo`
