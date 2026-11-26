import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { errors } from '@vinejs/vine'
import { DateTime } from 'luxon'
import Course from '#models/course'
import CourseContent from '#models/course_content'
import CourseModule from '#models/course_module'
import {
  createPageQueryValidator,
  createPageValidator,
  updatePageSettingsValidator,
} from '#validators/page_content'
import CourseStructureService, {
  CONFLICT_ERROR,
  DATE_ORDER_ERROR,
  EMPTY_PAGE_ERROR,
  availability,
  lockedContent,
  sameSecond,
} from '#services/course_structure_service'
import { syncPageImages } from '#services/page_image_attach_service'
import { imageMaxMb } from '../helpers/image_cap.js'
import { inclusiveEnd } from '../helpers/date_shift.js'
import {
  formatRemoved,
  isEmptyRich,
  mergeRemoved,
  sanitizeRich,
  nullIfEmpty,
} from '../helpers/rich_html.js'

/** Thrown inside the create transaction to roll it back when only refused images remained. */
class EmptyPage extends Error {}

function emptyPageError() {
  return new errors.E_VALIDATION_ERROR([
    { field: 'content', message: EMPTY_PAGE_ERROR, rule: 'required' },
  ])
}

/**
 * Page form, create and settings modes (UI-SPEC S3, D-02/D-04/D-06). The body is
 * edited in place on /learn through `PUT /contents/:contentId`, never here in settings.
 */
export default class PageContentsController {
  async create({ params, request, inertia, bouncer }: HttpContext) {
    const course = await Course.findOrFail(params.id)
    await bouncer.with('CoursePolicy').authorize('edit', course)
    const { section: sectionId } = await request.validateUsing(createPageQueryValidator)
    const section = await CourseModule.query()
      .where('id', sectionId)
      .where('course_id', course.id)
      .firstOrFail()

    return inertia.render('courses/contents/page_form', {
      mode: 'create',
      course: { id: course.id, title: course.title },
      section: { id: section.id, title: section.title },
      imageMaxMb: await imageMaxMb(course),
    })
  }

  async store({ params, request, response, session, bouncer }: HttpContext) {
    const course = await Course.findOrFail(params.id)
    await bouncer.with('CoursePolicy').authorize('edit', course)

    const payload = await request.validateUsing(createPageValidator)
    const { moduleId, redirectTo, content, availableFrom, availableUntil, ...fields } = payload

    const clean = sanitizeRich(content, 'page', 'save')
    if (isEmptyRich(clean.html)) throw emptyPageError()

    let page: CourseContent
    let removed: string[]
    try {
      const outcome = await db.transaction(async (trx) => {
        const created = await CourseStructureService.createContent(trx, course.id, moduleId, {
          ...fields,
          description: fields.description
            ? nullIfEmpty(sanitizeRich(fields.description, 'description', 'save').html)
            : null,
          contentType: 'page',
          content: clean.html,
          isPublished: fields.isPublished ?? false,
          completionType: fields.completionType ?? 'manual',
          showDescription: fields.showDescription ?? false,
          availableFrom: availableFrom ? DateTime.fromJSDate(availableFrom) : null,
          availableUntil: availableUntil ? inclusiveEnd(DateTime.fromJSDate(availableUntil)) : null,
        })
        if (typeof created === 'string') return created

        const synced = await syncPageImages(trx, created, course.id, clean.html)
        if (isEmptyRich(synced.html)) throw new EmptyPage()
        if (synced.html !== clean.html) {
          created.useTransaction(trx)
          await created.merge({ content: synced.html }).save()
        }
        return { created, removed: synced.removed }
      })
      if (typeof outcome === 'string') {
        session.flash('error', outcome)
        return response.redirect().back()
      }
      page = outcome.created
      removed = mergeRemoved(clean.removed, outcome.removed)
    } catch (error) {
      if (error instanceof EmptyPage) throw emptyPageError()
      throw error
    }

    session.flash('success', savedMessage(removed))
    return redirectAfterSave(response, course.id, page.id, redirectTo)
  }

  async settings({ params, inertia, bouncer }: HttpContext) {
    const { course, page } = await findPage(params)
    await bouncer.with('CoursePolicy').authorize('edit', course)

    return inertia.render('courses/contents/page_form', {
      mode: 'settings',
      course: { id: course.id, title: course.title },
      section: { id: page.module.id, title: page.module.title },
      imageMaxMb: await imageMaxMb(course),
      page: {
        id: page.id,
        title: page.title,
        description: page.description,
        showDescription: page.showDescription,
        isPublished: page.isPublished,
        availableFrom: page.availableFrom?.toISO() ?? null,
        availableUntil: page.availableUntil?.toISO() ?? null,
        completionType: page.completionType,
        updatedAt: page.updatedAt?.toISO() ?? null,
      },
    })
  }

  async updateSettings({ params, request, response, session, bouncer }: HttpContext) {
    const { course, page } = await findPage(params)
    await bouncer.with('CoursePolicy').authorize('edit', course)

    const payload = await request.validateUsing(updatePageSettingsValidator)
    const { updatedAt, redirectTo, availableFrom, availableUntil, ...fields } = payload

    if (!sameSecond(page.updatedAt, updatedAt)) {
      session.flash('error', CONFLICT_ERROR)
      return response.redirect().back()
    }
    const dates = availability(page, availableFrom, availableUntil)
    if (!dates) {
      session.flash('error', DATE_ORDER_ERROR)
      return response.redirect().back()
    }

    // Not sent → left as is; sent → description profile (PAGE-06)
    const description =
      fields.description === undefined
        ? {}
        : {
            description: fields.description
              ? nullIfEmpty(sanitizeRich(fields.description, 'description', 'save').html)
              : null,
          }
    // Re-check on the locked row: the check above can race a concurrent save (WR-01)
    const saved = await db.transaction(async (trx) => {
      const fresh = await lockedContent(trx, page.id)
      if (!sameSecond(fresh.updatedAt, updatedAt)) return false
      await fresh.merge({ ...fields, ...description, ...dates }).save()
      return true
    })
    if (!saved) {
      session.flash('error', CONFLICT_ERROR)
      return response.redirect().back()
    }

    session.flash('success', 'Paramètres enregistrés.')
    return redirectAfterSave(response, course.id, page.id, redirectTo)
  }
}

function savedMessage(removed: string[]): string {
  return removed.length > 0 ? `Page enregistrée. ${formatRemoved(removed)}.` : 'Page enregistrée.'
}

/** A page of course `params.id`; anything else (other type, other course) is a 404. */
async function findPage(params: Record<string, any>) {
  const course = await Course.findOrFail(params.id)
  const page = await CourseContent.query()
    .where('id', params.contentId)
    .where('content_type', 'page')
    .whereHas('module', (m) => m.where('course_id', course.id))
    .preload('module')
    .firstOrFail()
  return { course, page }
}

function redirectAfterSave(
  response: HttpContext['response'],
  courseId: number,
  pageId: number,
  to: 'course' | 'learn'
) {
  if (to === 'learn') {
    return response
      .redirect()
      .toRoute('courses.learn', { id: courseId }, { qs: { content: pageId } })
  }
  return response.redirect().toRoute('courses.show', { id: courseId })
}
