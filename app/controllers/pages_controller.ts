import type { HttpContext } from '@adonisjs/core/http'
import ContactMessage from '#models/contact_message'
import { contactValidator } from '#validators/contact'

const CONTACT_SUCCESS = 'Merci, votre message a bien été reçu. Nous vous répondrons rapidement.'

export default class PagesController {
  /**
   * Affiche la page À propos
   */
  async about({ inertia }: HttpContext) {
    return inertia.render('pages/about')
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

    await ContactMessage.create({
      name: payload.name,
      email: payload.email,
      subject: payload.subject,
      message: payload.message,
      userId: auth.user?.id ?? null,
      ipAddress: request.ip(),
    })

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
