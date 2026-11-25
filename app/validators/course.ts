import vine, { SimpleMessagesProvider } from '@vinejs/vine'
import type { FieldContext } from '@vinejs/vine/types'

export const courseImageCapMessage = (platformMax: number) =>
  `La limite ne peut pas dépasser ${platformMax} Mo, celle de la plateforme.`

/** A course can only lower the platform image cap (D-14). */
const belowPlatformCap = vine.createRule(
  (value: unknown, _options: undefined, field: FieldContext) => {
    if (typeof value !== 'number') return
    if (value > field.meta.platformMax) {
      field.report(courseImageCapMessage(field.meta.platformMax), 'belowPlatformCap', field)
    }
  }
)

/**
 * Validator for creating a new course
 */
export const createCourseValidator = vine.compile(
  vine.object({
    code: vine.string().trim().minLength(2).maxLength(20),
    title: vine.string().trim().minLength(3).maxLength(255),
    description: vine.string().trim().optional(),
    objectives: vine.string().trim().optional(),
    status: vine.enum(['draft', 'published', 'archived']).optional(),
    visibility: vine.enum(['public', 'private', 'unlisted']).optional(),
    maxStudents: vine.number().positive().optional(),
    allowEnrollment: vine.boolean().optional(),
    isFeatured: vine.boolean().optional(),
    startDate: vine.date({ formats: ['YYYY-MM-DD', 'ISO8601'] }).optional(),
    endDate: vine.date({ formats: ['YYYY-MM-DD', 'ISO8601'] }).optional(),
    thumbnailUrl: vine.string().url().optional(),
    coverImageUrl: vine.string().url().optional(),
    categoryId: vine.number().positive().optional().nullable(),
    level: vine.string().trim().maxLength(50).optional(),
    language: vine.string().trim().minLength(2).maxLength(10).optional(),
    estimatedHours: vine.number().positive().optional(),
    tags: vine.array(vine.string().trim()).optional(),
  })
)

/**
 * Validator for updating an existing course
 */
export const updateCourseValidator = vine.withMetaData<{ platformMax: number }>().compile(
  vine.object({
    code: vine.string().trim().minLength(2).maxLength(20).optional(),
    title: vine.string().trim().minLength(3).maxLength(255).optional(),
    description: vine.string().trim().optional(),
    objectives: vine.string().trim().optional(),
    status: vine.enum(['draft', 'published', 'archived']).optional(),
    visibility: vine.enum(['public', 'private', 'unlisted']).optional(),
    maxStudents: vine.number().positive().optional(),
    allowEnrollment: vine.boolean().optional(),
    isFeatured: vine.boolean().optional(),
    startDate: vine.date({ formats: ['YYYY-MM-DD', 'ISO8601'] }).optional(),
    endDate: vine.date({ formats: ['YYYY-MM-DD', 'ISO8601'] }).optional(),
    thumbnailUrl: vine.string().url().optional(),
    coverImageUrl: vine.string().url().optional(),
    categoryId: vine.number().positive().optional().nullable(),
    level: vine.string().trim().maxLength(50).optional(),
    language: vine.string().trim().minLength(2).maxLength(10).optional(),
    estimatedHours: vine.number().positive().optional(),
    tags: vine.array(vine.string().trim()).optional(),
    imageMaxMb: vine
      .number()
      .withoutDecimals()
      .min(1)
      .use(belowPlatformCap())
      .nullable()
      .optional(),
  })
)
updateCourseValidator.messagesProvider = new SimpleMessagesProvider({
  'imageMaxMb.number': 'Saisissez un nombre entier de Mo, au moins 1.',
  'imageMaxMb.withoutDecimals': 'Saisissez un nombre entier de Mo, au moins 1.',
  'imageMaxMb.min': 'Saisissez un nombre entier de Mo, au moins 1.',
})

/**
 * Validator for adding course permissions
 */
export const createCoursePermissionValidator = vine.compile(
  vine.object({
    userId: vine.number().positive(),
    permissionLevel: vine.enum(['view', 'edit', 'manage']),
    roleInCourse: vine.string().trim().maxLength(100).optional(),
  })
)
