import type { HttpContext } from '@adonisjs/core/http'
import Course from '#models/course'
import CourseContent from '#models/course_content'
import { editModeValidator } from '#validators/edit_mode'
import { EDIT_MODE_KEY, type EditModeState } from '../helpers/edit_mode.js'

/** Where "off" (and a refusal) lands, per page the switch was used on (D-12). */
const BACK_TO = { show: 'courses.show', learn: 'courses.learn' } as const

export default class EditModeController {
  /**
   * Turn « Mode d'édition » on or off. A view preference: it grants no right,
   * every write still authorizes itself. The course page becomes editable in
   * place; the policy re-check is toggleEditMode, the rule the switch is shown by.
   * On lands on the course page, also from /learn, except when a page is shown (Phase 6):
   * then on and off both stay on /learn with that page, where it is edited in place.
   * POST /edit-mode
   */
  async update({ request, response, session, bouncer, auth }: HttpContext) {
    const { enabled, courseId, from, contentId } = await request.validateUsing(editModeValidator)
    const course = await Course.findOrFail(courseId)

    // denies() + flash, not authorize(): on Inertia requests authorize() renders the full 403 page.
    if (await bouncer.with('CoursePolicy').denies('toggleEditMode', course)) {
      session.flash('error', 'Vous ne pouvez pas modifier ce cours. Contactez son responsable.')
      return response.redirect().toRoute(BACK_TO[from], { id: course.id })
    }

    // Only a page of this course keeps the user on /learn; the redirect is built from the named route.
    const page =
      from === 'learn' && contentId
        ? await CourseContent.query()
            .where('id', contentId)
            .where('content_type', 'page')
            .whereHas('module', (q) => q.where('course_id', course.id))
            .first()
        : null

    if (enabled) {
      const state: EditModeState = { userId: auth.user!.id }
      session.put(EDIT_MODE_KEY, state)
    } else {
      session.forget(EDIT_MODE_KEY)
    }

    if (page) {
      return response
        .redirect()
        .toRoute('courses.learn', { id: course.id }, { qs: { content: page.id } })
    }
    return response.redirect().toRoute(enabled ? 'courses.show' : BACK_TO[from], { id: course.id })
  }
}
