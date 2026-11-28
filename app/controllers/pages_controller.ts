import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import AppSetting from '#models/app_setting'
import ContactMessage from '#models/contact_message'
import MailService from '#services/mail_service'
import { contactValidator } from '#validators/contact'
import { sanitizeRich } from '../helpers/rich_html.js'
import { SHOWCASE_PAGE_HTML } from '../helpers/showcase_sample.js'

const CONTACT_SUCCESS = 'Merci, votre message a bien été reçu. Nous vous répondrons rapidement.'

export default class PagesController {
  /**
   * Affiche la page À propos
   */
  async about({ inertia }: HttpContext) {
    return inertia.render('pages/about')
  }

  /**
   * Page vitrine du design system, publique, données fixes
   */
  async showcase({ inertia }: HttpContext) {
    // Same render pass as the learner view, so the sample shows the real markup (D-05.1)
    return inertia.render('showcase', {
      samplePage: sanitizeRich(SHOWCASE_PAGE_HTML, 'page', 'render').html,
    })
  }

  /**
   * Affiche la page Contact
   */
  async contact({ inertia }: HttpContext) {
    return inertia.render('pages/contact')
  }

  /**
   * Enregistre un message du formulaire de contact (public, limité par IP)
   */
  async storeContact({ request, response, session, auth }: HttpContext) {
    const payload = await request.validateUsing(contactValidator)

    // Honeypot rempli : même réponse qu'un succès, rien n'est stocké
    if (payload.website) {
      session.flash('success', CONTACT_SUCCESS)
      return response.redirect().back()
    }

    const message = await ContactMessage.create({
      name: payload.name,
      email: payload.email,
      subject: payload.subject,
      message: payload.message,
      userId: auth.user?.id ?? null,
      ipAddress: request.ip(),
    })

    // Persisted first: a missing config or failed send never loses the message nor reaches the visitor.
    // Logs carry the row id only, never the visitor's name, e-mail or text.
    const failed = (error: unknown) =>
      logger.error(
        'contact message %d stored, notification failed: %s',
        message.id,
        (error as Error).message
      )
    try {
      const settings = await AppSetting.getActiveSettings()
      const to = settings?.contactEmail
      const { transport, from } = MailService
      if (transport && from && to) {
        // Not awaited: the visitor never waits for SMTP (WR-02); notified_at IS NULL marks unsent rows
        MailService.background(async () => {
          try {
            await transport.sendMail({
              from,
              to,
              replyTo: payload.email,
              subject: `[Contact] ${payload.subject}`,
              text: `${payload.name} <${payload.email}>\n\n${payload.message}`,
            })
            message.notifiedAt = DateTime.now()
            await message.save()
          } catch (error) {
            failed(error)
          }
        })
      } else {
        logger.warn(
          'contact message %d stored, notification skipped: mail not configured',
          message.id
        )
      }
    } catch (error) {
      failed(error)
    }

    session.flash('success', CONTACT_SUCCESS)
    return response.redirect().back()
  }

  /**
   * Affiche la page Politique de confidentialité
   */
  async privacy({ inertia }: HttpContext) {
    return inertia.render('pages/privacy')
  }
}
