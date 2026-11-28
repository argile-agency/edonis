import vine from '@vinejs/vine'

/**
 * Query strings are not touched by the bodyparser's `convertEmptyStringsToNull`
 * (it only applies to request bodies), and the listing pages send empty filters
 * as `?search=&role=&status=`. Each field therefore maps `''` to `null` before
 * validation so an empty filter means "no filter" instead of a validation error.
 */
const emptyToNull = (value: unknown) => (value === '' ? null : value)

/** Integer, bounded query-string numbers: `1.5` and `1e20` are validation errors, never a 500. */
const MAX_PAGE = 100_000
const MAX_ID = 2_147_483_647
const page = () => vine.number().withoutDecimals().min(1).max(MAX_PAGE)
const id = () => vine.number().withoutDecimals().positive().max(MAX_ID)

/**
 * Admin user listing filters (GET /admin/users).
 * `limit` is bounded to prevent unbounded page sizes.
 */
export const userIndexQueryValidator = vine.compile(
  vine.object({
    page: page().parse(emptyToNull).optional().nullable(),
    limit: vine.number().withoutDecimals().min(1).max(100).parse(emptyToNull).optional().nullable(),
    search: vine.string().trim().maxLength(255).parse(emptyToNull).optional().nullable(),
    role: vine.string().trim().maxLength(50).parse(emptyToNull).optional().nullable(),
    status: vine.enum(['active', 'inactive']).parse(emptyToNull).optional().nullable(),
  })
)

/**
 * Admin audit-log listing filters (GET /admin/audit-logs).
 * Dates are strictly `YYYY-MM-DD` and `userId` must be numeric, so malformed
 * filters are rejected by validation instead of reaching the database.
 */
export const auditLogIndexQueryValidator = vine.compile(
  vine.object({
    page: page().parse(emptyToNull).optional().nullable(),
    action: vine.string().trim().maxLength(100).parse(emptyToNull).optional().nullable(),
    userId: id().parse(emptyToNull).optional().nullable(),
    resourceType: vine.string().trim().maxLength(100).parse(emptyToNull).optional().nullable(),
    dateFrom: vine
      .date({ formats: ['YYYY-MM-DD'] })
      .parse(emptyToNull)
      .optional()
      .nullable(),
    dateTo: vine
      .date({ formats: ['YYYY-MM-DD'] })
      .parse(emptyToNull)
      .optional()
      .nullable(),
  })
)

/**
 * Evaluations listing filters (GET /evaluations, D-06).
 * `sort` and `direction` are enums mapped to fixed columns by the controller.
 */
export const evaluationIndexQueryValidator = vine.compile(
  vine.object({
    page: page().parse(emptyToNull).optional().nullable(),
    courseId: id().parse(emptyToNull).optional().nullable(),
    assignmentId: id().parse(emptyToNull).optional().nullable(),
    sort: vine
      .enum(['submitted_at', 'student', 'assignment'])
      .parse(emptyToNull)
      .optional()
      .nullable(),
    direction: vine.enum(['asc', 'desc']).parse(emptyToNull).optional().nullable(),
  })
)
