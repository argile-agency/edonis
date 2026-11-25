import vine, { SimpleMessagesProvider } from '@vinejs/vine'

/** Page form (UI-SPEC S3). The description is rich HTML, sanitized by the controller (06-14). */
const settingsFields = {
  title: vine.string().trim().minLength(1).maxLength(255),
  description: vine.string().trim().maxLength(20000).nullable().optional(),
  showDescription: vine.boolean().optional(),
  isPublished: vine.boolean().optional(),
  availableFrom: vine.date().nullable().optional(),
  availableUntil: vine.date().nullable().optional(),
  completionType: vine.enum(['manual', 'view']).optional(),
  redirectTo: vine.enum(['course', 'learn']),
}

const messages = new SimpleMessagesProvider({
  'title.required': 'Saisissez le nom de la page.',
  'title.minLength': 'Saisissez le nom de la page.',
  'content.required': 'Saisissez le contenu de la page.',
})

export const createPageValidator = vine.compile(
  vine.object({
    moduleId: vine.number().positive(),
    ...settingsFields,
    content: vine.string().maxLength(1_000_000),
  })
)
createPageValidator.messagesProvider = messages

export const updatePageSettingsValidator = vine.compile(
  vine.object({
    ...settingsFields,
    // Conflict token: compared to the second with the stored updated_at
    updatedAt: vine.string().nullable(),
  })
)
updatePageSettingsValidator.messagesProvider = messages

/** `?section=` of the create form. */
export const createPageQueryValidator = vine.compile(
  vine.object({ section: vine.number().positive() })
)

/** Copy-from-URL image import (06-17). The scheme, host and port are checked by safeFetchToFile. */
export const pageImageImportValidator = vine.compile(
  vine.object({ url: vine.string().trim().minLength(1).maxLength(2000) })
)
