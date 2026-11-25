import vine from '@vinejs/vine'

// Module validators
export const createModuleValidator = vine.compile(
  vine.object({
    courseId: vine.number(),
    parentId: vine.number().optional(),
    title: vine.string().trim().minLength(1).maxLength(255),
    description: vine.string().trim().optional(),
    order: vine.number().optional(),
    isPublished: vine.boolean().optional(),
    availableFrom: vine.date().optional(),
    availableUntil: vine.date().optional(),
    requirePreviousCompletion: vine.boolean().optional(),
    estimatedTime: vine.number().optional(),
  })
)

export const updateModuleValidator = vine.compile(
  vine.object({
    title: vine.string().trim().minLength(1).maxLength(255).optional(),
    description: vine.string().trim().nullable().optional(),
    order: vine.number().optional(),
    isPublished: vine.boolean().optional(),
    availableFrom: vine.date().nullable().optional(),
    availableUntil: vine.date().nullable().optional(),
    requirePreviousCompletion: vine.boolean().optional(),
    estimatedTime: vine.number().optional(),
    // Conflict token: absent = no check, present (even null) = compared to the second
    updatedAt: vine.string().nullable().optional(),
  })
)

/**
 * Move a section. `parentId` null means the course root; `position` is the
 * 0-based index among the destination siblings, with the moved section excluded.
 */
export const moveModuleValidator = vine.compile(
  vine.object({
    parentId: vine.number().positive().nullable(),
    position: vine.number().withoutDecimals().min(0),
    updatedAt: vine.string().nullable(),
  })
)

// Content validators
export const createContentValidator = vine.compile(
  vine.object({
    moduleId: vine.number(),
    contentType: vine.enum(['page', 'file', 'video', 'link', 'assignment', 'quiz']),
    title: vine.string().trim().minLength(1).maxLength(255),
    description: vine.string().trim().maxLength(20000).optional(),
    content: vine.string().maxLength(1_000_000).optional(),
    fileUrl: vine.string().trim().url().maxLength(500).optional(),
    fileName: vine.string().trim().maxLength(255).optional(),
    fileSize: vine.number().optional(),
    fileType: vine.string().trim().maxLength(100).optional(),
    externalUrl: vine.string().trim().url().maxLength(500).optional(),
    metadata: vine.object({}).optional(),
    order: vine.number().optional(),
    isPublished: vine.boolean().optional(),
    availableFrom: vine.date().optional(),
    availableUntil: vine.date().optional(),
    completionRequired: vine.boolean().optional(),
    completionType: vine.enum(['manual', 'view', 'submit', 'grade']).optional(),
    minTimeRequired: vine.number().optional(),
    maxPoints: vine.number().optional(),
    dueDate: vine.date().optional(),
    allowLateSubmissions: vine.boolean().optional(),
    latePenaltyPercent: vine.number().min(0).max(100).optional(),
    estimatedTime: vine.number().optional(),
  })
)

export const updateContentValidator = vine.compile(
  vine.object({
    title: vine.string().trim().minLength(1).maxLength(255).optional(),
    description: vine.string().trim().maxLength(20000).nullable().optional(),
    content: vine.string().maxLength(1_000_000).optional(),
    fileUrl: vine.string().trim().url().maxLength(500).optional(),
    fileName: vine.string().trim().maxLength(255).optional(),
    fileSize: vine.number().optional(),
    fileType: vine.string().trim().maxLength(100).optional(),
    externalUrl: vine.string().trim().url().maxLength(500).optional(),
    metadata: vine.object({}).optional(),
    order: vine.number().optional(),
    isPublished: vine.boolean().optional(),
    availableFrom: vine.date().nullable().optional(),
    availableUntil: vine.date().nullable().optional(),
    completionRequired: vine.boolean().optional(),
    completionType: vine.enum(['manual', 'view', 'submit', 'grade']).optional(),
    minTimeRequired: vine.number().optional(),
    maxPoints: vine.number().optional(),
    dueDate: vine.date().optional(),
    allowLateSubmissions: vine.boolean().optional(),
    latePenaltyPercent: vine.number().min(0).max(100).optional(),
    estimatedTime: vine.number().optional(),
    // Conflict token: absent = no check, present (even null) = compared to the second
    updatedAt: vine.string().nullable().optional(),
  })
)

// Reorder validators
export const reorderModulesValidator = vine.compile(
  vine.object({
    modules: vine.array(
      vine.object({
        id: vine.number(),
        order: vine.number(),
      })
    ),
  })
)

export const reorderContentsValidator = vine.compile(
  vine.object({
    contents: vine.array(
      vine.object({
        id: vine.number(),
        order: vine.number(),
      })
    ),
  })
)

/**
 * Move a content item. `position` is the 0-based index among the destination
 * section's contents, with the moved item excluded; `updatedAt` is the conflict token.
 */
export const moveContentValidator = vine.compile(
  vine.object({
    moduleId: vine.number().positive(),
    position: vine.number().withoutDecimals().min(0),
    updatedAt: vine.string().nullable(),
  })
)

/**
 * Query string of the learn player: `?content=<id>` must be a positive integer id.
 */
export const learnQueryValidator = vine.compile(
  vine.object({
    content: vine.number().positive().optional(),
  })
)

// Progress validators
export const updateProgressValidator = vine.compile(
  vine.object({
    status: vine.enum(['not_started', 'in_progress', 'completed']).optional(),
    timeSpent: vine.number().optional(),
  })
)
