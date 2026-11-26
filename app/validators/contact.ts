import vine from '@vinejs/vine'

/**
 * Validator pour le formulaire de contact public.
 * CR/LF refusés dans `name` et `subject` (injection d'en-têtes e-mail).
 */
export const contactValidator = vine.compile(
  vine.object({
    name: vine
      .string()
      .trim()
      .minLength(2)
      .maxLength(255)
      .regex(/^[^\r\n]*$/),
    email: vine.string().trim().email().maxLength(255),
    subject: vine
      .string()
      .trim()
      .minLength(3)
      .maxLength(200)
      .regex(/^[^\r\n]*$/),
    message: vine.string().trim().minLength(10).maxLength(5000),
    // Honeypot: hidden in the form, only bots fill it
    website: vine.string().nullable().optional(),
  })
)
