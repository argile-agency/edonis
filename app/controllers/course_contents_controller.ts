import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Course from '#models/course'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import ContentProgress from '#models/content_progress'
import {
  createModuleValidator,
  updateModuleValidator,
  createContentValidator,
  updateContentValidator,
  reorderModulesValidator,
  reorderContentsValidator,
  updateProgressValidator,
  learnQueryValidator,
  moveContentValidator,
  moveModuleValidator,
} from '#validators/course_content'
import AuditService from '#services/audit_service'
import TrashService from '#services/trash_service'
import CourseStructureService, {
  CONFLICT_ERROR,
  DATE_ORDER_ERROR,
  DEPTH_ERROR,
  EMPTY_PAGE_ERROR,
  PARENT_ERROR,
  availability,
  lockedContent,
  sameSecond,
} from '#services/course_structure_service'
import { EDIT_MODE_KEY, isEditModeOn, type EditModeState } from '../helpers/edit_mode.js'
import { inclusiveEnd } from '../helpers/date_shift.js'
import {
  formatRemoved,
  isEmptyRich,
  mergeRemoved,
  sanitizeRich,
  nullIfEmpty,
} from '../helpers/rich_html.js'
import { imageMaxMb } from '../helpers/image_cap.js'
import { syncPageImages } from '#services/page_image_attach_service'

const DATE_ORDER_BODY = { errors: [{ field: 'availableUntil', message: DATE_ORDER_ERROR }] }

/** Same negotiation as the exception handler: Inertia and no Accept header resolve to html. */
function wantsJson(request: HttpContext['request']): boolean {
  return request.accepts(['html', 'json']) === 'json'
}

/** 409 body; attributes only, so preloaded relations are not sent back. */
function conflictBody(row: CourseModule | CourseContent) {
  return { code: 'E_CONFLICT', message: CONFLICT_ERROR, item: row.serializeAttributes() }
}

/** Thrown inside a save transaction to roll it back. */
class StaleRow extends Error {
  constructor(public row: CourseContent) {
    super('stale')
  }
}
class EmptyBody extends Error {}

function savedItem(row: CourseModule | CourseContent) {
  return { id: row.id, updatedAt: row.updatedAt?.toISO() ?? null }
}

export default class CourseContentsController {
  /**
   * Compat entry for old links and post-action redirects: turns edit mode on
   * and opens the course page (Phase 5.4). The route's staff group plus `edit`
   * equals « may toggle »; outsiders get the 403 page before any session write.
   */
  async builder({ params, bouncer, session, auth, response }: HttpContext) {
    const course = await Course.findOrFail(params.id)
    await bouncer.with('CoursePolicy').authorize('edit', course)

    session.put(EDIT_MODE_KEY, { userId: auth.user!.id } satisfies EditModeState)
    return response.redirect().toRoute('courses.show', { id: course.id })
  }

  /**
   * Display course player/viewer for students
   */
  async learn(ctx: HttpContext) {
    const { inertia, params, auth, response, request, bouncer } = ctx
    const user = auth.user!
    const { content: contentId } = await request.validateUsing(learnQueryValidator)

    const course = await Course.query()
      .where('id', params.id)
      .preload('modules', (moduleQuery) => {
        moduleQuery
          .where('is_published', true)
          .whereNull('parent_id')
          .orderBy('order', 'asc')
          .preload('children', (childQuery) => {
            childQuery
              .where('is_published', true)
              .orderBy('order', 'asc')
              .preload('contents', (contentQuery) => {
                contentQuery.where('is_published', true).orderBy('order', 'asc')
              })
          })
          .preload('contents', (contentQuery) => {
            contentQuery.where('is_published', true).orderBy('order', 'asc')
          })
      })
      .firstOrFail()

    // Not allowed to learn: back to the course page (enrolment happens there)
    if (await bouncer.with('CoursePolicy').denies('learn', course)) {
      return response.redirect().toRoute('courses.show', { id: course.id })
    }

    // Editors open drafts too (« Enregistrer et afficher » on a new page); the outline stays published-only
    const canEditCourse = await bouncer.with('CoursePolicy').allows('edit', course)

    // Get current content or first available content
    let currentContent: CourseContent | null = null
    if (contentId) {
      // Scoped to this course: another course's content id is a 404
      const query = CourseContent.query()
        .where('id', contentId)
        .whereHas('module', (moduleQuery) => moduleQuery.where('course_id', course.id))
      if (!canEditCourse) query.where('is_published', true)
      currentContent = await query.firstOrFail()
    } else {
      // Find first available content
      for (const module of course.modules) {
        if (module.contents.length > 0) {
          currentContent = module.contents[0]
          break
        }
        for (const child of module.children) {
          if (child.contents.length > 0) {
            currentContent = child.contents[0]
            break
          }
        }
        if (currentContent) break
      }
    }

    // Get progress for current content
    let progress = null
    if (currentContent) {
      progress = await ContentProgress.getOrCreate(user.id, currentContent.id)
      await progress.markAsStarted()
    }

    // Get all user's progress for this course
    const allContentIds: number[] = []
    course.modules.forEach((module) => {
      module.contents.forEach((content) => allContentIds.push(content.id))
      module.children.forEach((child) => {
        child.contents.forEach((content) => allContentIds.push(content.id))
      })
    })

    const allProgress = await ContentProgress.query()
      .where('user_id', user.id)
      .whereIn('content_id', allContentIds)

    const progressMap = new Map(allProgress.map((p) => [p.contentId, p]))

    // The page injects this HTML as-is: sanitize at render so rows saved before this guard are covered too
    const shownContent = currentContent?.serialize()
    if (shownContent?.contentType === 'page' && shownContent.content) {
      shownContent.content = sanitizeRich(shownContent.content, 'page', 'render').html
    }
    const description = shownContent?.contentType === 'page' && shownContent.description
    if (description)
      shownContent.description = sanitizeRich(description, 'description', 'render').html

    // In-place editor source: the save profile, so render-only attributes never reach it
    const editing =
      canEditCourse && isEditModeOn(ctx) && currentContent?.contentType === 'page'
        ? {
            pageSource: sanitizeRich(currentContent.content ?? '', 'page', 'save').html,
            imageMaxMb: await imageMaxMb(course),
          }
        : {}

    return inertia.render('courses/learn', {
      ...editing,
      course: course.serialize(),
      modules: course.modules.map((m) => m.serialize()),
      currentContent: shownContent,
      progress: progress?.serialize(),
      progressMap: Object.fromEntries(progressMap.entries()),
      courseEditing: {
        courseId: course.id,
        canEdit: await bouncer.with('CoursePolicy').allows('toggleEditMode', course),
      },
    })
  }

  /**
   * Display course outline
   */
  async outline({ inertia, params, auth, bouncer }: HttpContext) {
    const user = auth.user!
    const course = await Course.query()
      .where('id', params.id)
      .preload('modules', (moduleQuery) => {
        moduleQuery
          .where('is_published', true)
          .whereNull('parent_id')
          .orderBy('order', 'asc')
          .preload('children', (childQuery) => {
            childQuery
              .where('is_published', true)
              .orderBy('order', 'asc')
              .preload('contents', (contentQuery) => {
                contentQuery.where('is_published', true).orderBy('order', 'asc')
              })
          })
          .preload('contents', (contentQuery) => {
            contentQuery.where('is_published', true).orderBy('order', 'asc')
          })
      })
      .firstOrFail()

    await bouncer.with('CoursePolicy').authorize('learn', course)

    // Get all user's progress
    const allContentIds: number[] = []
    course.modules.forEach((module) => {
      module.contents.forEach((content) => allContentIds.push(content.id))
      module.children.forEach((child) => {
        child.contents.forEach((content) => allContentIds.push(content.id))
      })
    })

    const allProgress = await ContentProgress.query()
      .where('user_id', user.id)
      .whereIn('content_id', allContentIds)

    const progressMap = new Map(allProgress.map((p) => [p.contentId, p.serialize()]))

    return inertia.render('courses/outline', {
      course: course.serialize(),
      modules: course.modules.map((m) => m.serialize()),
      progressMap: Object.fromEntries(progressMap.entries()),
      canEdit: await bouncer.with('CoursePolicy').allows('edit', course),
    })
  }

  // ==================== MODULE MANAGEMENT ====================

  /**
   * Create a new module
   */
  async createModule({ request, response, session, bouncer }: HttpContext) {
    const payload = await request.validateUsing(createModuleValidator)

    const course = await Course.findOrFail(payload.courseId)
    await bouncer.with('CoursePolicy').authorize('edit', course)

    // Same lock as moves and deletes: the parent cannot vanish or go deeper meanwhile
    const error = await db.transaction(async (trx) => {
      await Course.query({ client: trx }).where('id', course.id).forUpdate().first()

      const siblings = CourseModule.query({ client: trx }).where('course_id', course.id)
      if (payload.parentId) {
        // The parent must be a module of the same course
        const parent = await CourseModule.query({ client: trx })
          .where('id', payload.parentId)
          .where('course_id', course.id)
          .first()
        if (!parent) return PARENT_ERROR
        // A parent that is itself a sub-section would put this one past 2 levels (D-02)
        if (parent.parentId !== null) return DEPTH_ERROR
        siblings.where('parent_id', parent.id)
      } else {
        siblings.whereNull('parent_id')
      }

      const maxOrderResult = await siblings
        .pojo<{ maxOrder: number | null }>() // trash-ok: max order over trashed rows only leaves a gap
        .max('order as maxOrder')
      const maxOrder = maxOrderResult[0]?.maxOrder ?? null
      const order = payload.order ?? (maxOrder || 0) + 1

      await CourseModule.create(
        {
          ...payload,
          availableFrom: payload.availableFrom ? DateTime.fromJSDate(payload.availableFrom) : null,
          availableUntil: payload.availableUntil
            ? inclusiveEnd(DateTime.fromJSDate(payload.availableUntil))
            : null,
          order,
        },
        { client: trx }
      )
      return null
    })

    if (error) {
      session.flash('error', error)
      return response.redirect().back()
    }
    session.flash('success', 'Module créé avec succès')
    return response.redirect().back()
  }

  /**
   * Update a module
   */
  async updateModule({ request, params, response, session, bouncer }: HttpContext) {
    const module = await CourseModule.query()
      .where('id', params.moduleId)
      .preload('course')
      .firstOrFail()

    await bouncer.with('CoursePolicy').authorize('edit', module.course)

    const payload = await request.validateUsing(updateModuleValidator)
    const { updatedAt: expected, availableFrom, availableUntil, ...changes } = payload
    const json = wantsJson(request)

    if (expected !== undefined && !sameSecond(module.updatedAt, expected)) {
      if (json) return response.status(409).json(conflictBody(module))
      session.flash('error', CONFLICT_ERROR)
      return response.redirect().back()
    }

    const dates = availability(module, availableFrom, availableUntil)
    if (!dates) {
      if (json) return response.status(422).json(DATE_ORDER_BODY)
      session.flash('error', DATE_ORDER_ERROR)
      return response.redirect().back()
    }

    await module.merge({ ...changes, ...dates }).save()

    if (json) return response.json({ item: savedItem(module) })
    session.flash('success', 'Module mis à jour avec succès')
    return response.redirect().back()
  }

  /**
   * Move a section to `position` under `parentId` (null = course root) in the
   * same course (JSON). 409 on a stale token, 422 on a cycle, a foreign parent
   * or a depth beyond 2 levels. The only way to re-parent a section.
   */
  async moveModule(ctx: HttpContext) {
    const { params, request, response, bouncer } = ctx
    const module = await CourseModule.query()
      .where('id', params.moduleId)
      .preload('course')
      .firstOrFail()
    const course = module.course

    await bouncer.with('CoursePolicy').authorize('edit', course)

    const payload = await request.validateUsing(moveModuleValidator)

    // Every check runs before the first write, so an early return writes nothing
    const result = await db.transaction(async (trx) => {
      await Course.query({ client: trx }).where('id', course.id).forUpdate().first()

      const fresh = await CourseModule.query({ client: trx }).where('id', module.id).firstOrFail()
      if (!sameSecond(fresh.updatedAt, payload.updatedAt)) {
        const body = { code: 'E_CONFLICT', message: CONFLICT_ERROR, item: fresh.serialize() }
        return { status: 409, body, moved: null }
      }

      const outcome = await CourseStructureService.moveModule(
        trx,
        course.id,
        fresh,
        payload.parentId,
        payload.position
      )
      if (!outcome.ok) {
        return { status: 422, body: { code: outcome.code, message: outcome.message }, moved: null }
      }

      const item = { id: fresh.id, updatedAt: fresh.updatedAt?.toISO() ?? null }
      return { status: 200, body: { item }, moved: outcome }
    })

    if (result.moved) {
      await AuditService.logFromContext(ctx, {
        action: 'course.module.move',
        resourceType: 'CourseModule',
        resourceId: module.id,
        metadata: {
          courseId: course.id,
          fromParentId: result.moved.fromParentId,
          toParentId: result.moved.toParentId,
          position: result.moved.position,
        },
      })
    }

    return response.status(result.status).json(result.body)
  }

  /**
   * Move a section and its whole subtree to the trash (D-03): one batch, one audit row.
   */
  async deleteModule(ctx: HttpContext) {
    const { params, request, response, session, bouncer, auth } = ctx
    const module = await CourseModule.query()
      .where('id', params.moduleId)
      .preload('course')
      .firstOrFail()

    await bouncer.with('CoursePolicy').authorize('edit', module.course)

    const batch = await db.transaction(async (trx) => {
      await Course.query({ client: trx }).where('id', module.courseId).forUpdate().first()
      // Trashed by another editor meanwhile: 404, nothing written
      await CourseModule.query({ client: trx }).where('id', module.id).firstOrFail()
      const result = await TrashService.trash(
        trx,
        module.courseId,
        { sectionIds: [module.id], contentIds: [] },
        auth.user!.id
      )
      // In the transaction: committed ⇔ audited
      await AuditService.logFromContext(
        ctx,
        {
          action: 'course.module.delete',
          resourceType: 'CourseModule',
          resourceId: module.id,
          metadata: { courseId: module.courseId, batch: result.batch, ...result.deleted },
        },
        trx
      )
      return result.batch
    })

    if (wantsJson(request)) return response.json({ item: { id: module.id }, batch })
    session.flash('success', `« ${module.title} » déplacé dans la corbeille.`)
    return response.redirect().back()
  }

  /**
   * Reorder modules
   */
  async reorderModules({ request, params, response, session, bouncer }: HttpContext) {
    const course = await Course.findOrFail(params.id)

    await bouncer.with('CoursePolicy').authorize('edit', course)

    const payload = await request.validateUsing(reorderModulesValidator)

    // Ids outside this course match no row and are ignored
    await db.transaction(async (trx) => {
      for (const item of payload.modules) {
        // update() bypasses the hide-trashed hooks: keep a trashed row's restore position
        await CourseModule.query({ client: trx })
          .where('id', item.id)
          .where('course_id', course.id)
          .whereNull('course_modules.deleted_at')
          .update({ order: item.order })
      }
    })

    session.flash('success', 'Modules réordonnés avec succès')
    return response.redirect().back()
  }

  // ==================== CONTENT MANAGEMENT ====================

  /**
   * Create a new content item
   */
  async createContent({ request, response, session, bouncer }: HttpContext) {
    const payload = await request.validateUsing(createContentValidator)

    const module = await CourseModule.query()
      .where('id', payload.moduleId)
      .preload('course')
      .firstOrFail()

    await bouncer.with('CoursePolicy').authorize('edit', module.course)
    const courseId = module.course.id

    const { moduleId, availableFrom, availableUntil, dueDate, ...attributes } = payload
    // No write path stores unsanitized HTML (PAGE-06)
    const clean =
      attributes.content === undefined ? null : sanitizeRich(attributes.content, 'page', 'save')
    const created = await db.transaction(async (trx) => {
      const row = await CourseStructureService.createContent(trx, courseId, moduleId, {
        ...attributes,
        ...(attributes.contentType === 'page' && attributes.description
          ? {
              description: nullIfEmpty(
                sanitizeRich(attributes.description, 'description', 'save').html
              ),
            }
          : {}),
        ...(clean ? { content: clean.html } : {}),
        availableFrom: availableFrom ? DateTime.fromJSDate(availableFrom) : null,
        availableUntil: availableUntil ? inclusiveEnd(DateTime.fromJSDate(availableUntil)) : null,
        dueDate: dueDate ? DateTime.fromJSDate(dueDate) : null,
      })
      if (typeof row === 'string' || !clean || row.contentType !== 'page') return row
      const synced = await syncPageImages(trx, row, courseId, clean.html)
      if (synced.html !== clean.html) {
        row.useTransaction(trx)
        await row.merge({ content: synced.html }).save()
      }
      return row
    })

    if (typeof created === 'string') {
      session.flash('error', created)
      return response.redirect().back()
    }
    session.flash('success', 'Contenu créé avec succès')
    return response.redirect().back()
  }

  /**
   * Update a content item
   */
  async updateContent({ request, params, response, session, bouncer }: HttpContext) {
    const content = await CourseContent.query()
      .where('id', params.contentId)
      .preload('module', (query) => query.preload('course'))
      .firstOrFail()

    await bouncer.with('CoursePolicy').authorize('edit', content.module.course)

    const payload = await request.validateUsing(updateContentValidator)
    const { updatedAt: expected, availableFrom, availableUntil, dueDate, ...changes } = payload
    const json = wantsJson(request)

    const isPage = content.contentType === 'page'

    const conflict = (row: CourseContent) => {
      if (!json) {
        session.flash('error', CONFLICT_ERROR)
        return response.redirect().back()
      }
      // The editor reloads this; the raw stored HTML must not reach it as is
      const latest = isPage ? { html: sanitizeRich(row.content ?? '', 'page', 'save').html } : {}
      return response.status(409).json({ ...conflictBody(row), ...latest })
    }
    const emptyPage = () => {
      if (json) return response.status(422).json({ code: 'empty', message: EMPTY_PAGE_ERROR })
      session.flash('error', EMPTY_PAGE_ERROR)
      return response.redirect().back()
    }

    if (expected !== undefined && !sameSecond(content.updatedAt, expected)) {
      return conflict(content)
    }

    const dates = availability(content, availableFrom, availableUntil)
    if (!dates) {
      if (json) return response.status(422).json(DATE_ORDER_BODY)
      session.flash('error', DATE_ORDER_ERROR)
      return response.redirect().back()
    }

    // No write path stores unsanitized HTML (PAGE-06)
    const clean =
      changes.content === undefined ? null : sanitizeRich(changes.content, 'page', 'save')
    if (clean && isPage && isEmptyRich(clean.html)) return emptyPage()

    let removed: string[]
    try {
      removed = await db.transaction(async (trx) => {
        // The check above can race a concurrent save; re-check on the locked row (WR-01)
        if (expected !== undefined) {
          const fresh = await lockedContent(trx, content.id)
          if (!sameSecond(fresh.updatedAt, expected)) throw new StaleRow(fresh)
        }
        let html = clean?.html
        let imageRemoved: string[] = []
        if (clean && isPage) {
          ;({ html, removed: imageRemoved } = await syncPageImages(
            trx,
            content,
            content.module.course.id,
            clean.html
          ))
          // Only refused images were left (WR-03)
          if (isEmptyRich(html)) throw new EmptyBody()
        }
        content.useTransaction(trx)
        await content
          .merge({
            ...changes,
            // Only when sent: a body or panel save must not touch the description
            ...(isPage && changes.description
              ? {
                  description: nullIfEmpty(
                    sanitizeRich(changes.description, 'description', 'save').html
                  ),
                }
              : {}),
            ...(html === undefined ? {} : { content: html }),
            ...dates,
            dueDate: dueDate ? DateTime.fromJSDate(dueDate) : undefined,
          })
          .save()
        return clean ? mergeRemoved(clean.removed, imageRemoved) : []
      })
    } catch (error) {
      if (error instanceof StaleRow) return conflict(error.row)
      if (error instanceof EmptyBody) return emptyPage()
      throw error
    }

    if (json) {
      return response.json(
        clean
          ? { item: savedItem(content), html: content.content, removed }
          : { item: savedItem(content) }
      )
    }
    const report = removed.length > 0 ? `. ${formatRemoved(removed)}.` : ''
    session.flash('success', `Contenu mis à jour avec succès${report}`)
    return response.redirect().back()
  }

  /**
   * Move a content item to the trash: one batch, one audit row. Its progress
   * and file pivot rows stay for a restore.
   */
  async deleteContent(ctx: HttpContext) {
    const { params, request, response, session, bouncer, auth } = ctx
    const content = await CourseContent.query()
      .where('id', params.contentId)
      .preload('module', (query) => query.preload('course'))
      .firstOrFail()
    const courseId = content.module.course.id

    await bouncer.with('CoursePolicy').authorize('edit', content.module.course)

    const batch = await db.transaction(async (trx) => {
      await Course.query({ client: trx }).where('id', courseId).forUpdate().first()
      // Trashed by another editor meanwhile: 404, nothing written
      await CourseContent.query({ client: trx }).where('id', content.id).firstOrFail()
      const result = await TrashService.trash(
        trx,
        courseId,
        { sectionIds: [], contentIds: [content.id] },
        auth.user!.id
      )
      await AuditService.logFromContext(
        ctx,
        {
          action: 'course.content.delete',
          resourceType: 'CourseContent',
          resourceId: content.id,
          metadata: {
            courseId,
            moduleId: content.moduleId,
            batch: result.batch,
            ...result.deleted,
          },
        },
        trx
      )
      return result.batch
    })

    if (wantsJson(request)) return response.json({ item: { id: content.id }, batch })
    session.flash('success', `« ${content.title} » déplacé dans la corbeille.`)
    return response.redirect().back()
  }

  /**
   * Move a content item to `position` in a section of the same course (JSON).
   * 409 on a stale `updatedAt` token, 422 on an invalid destination.
   */
  async moveContent(ctx: HttpContext) {
    const { params, request, response, bouncer } = ctx
    const content = await CourseContent.query()
      .where('id', params.contentId)
      .preload('module', (query) => query.preload('course'))
      .firstOrFail()
    const course = content.module.course

    await bouncer.with('CoursePolicy').authorize('edit', course)

    const payload = await request.validateUsing(moveContentValidator)

    // Every check runs before the first write, so an early return writes nothing
    const result = await db.transaction(async (trx) => {
      await Course.query({ client: trx }).where('id', course.id).forUpdate().first()

      const fresh = await CourseContent.query({ client: trx }).where('id', content.id).firstOrFail()
      if (!sameSecond(fresh.updatedAt, payload.updatedAt)) {
        const body = { code: 'E_CONFLICT', message: CONFLICT_ERROR, item: fresh.serialize() }
        return { status: 409, body, moved: null }
      }

      const outcome = await CourseStructureService.moveContent(
        trx,
        course.id,
        fresh,
        payload.moduleId,
        payload.position
      )
      if (!outcome.ok) {
        return { status: 422, body: { code: outcome.code, message: outcome.message }, moved: null }
      }

      const item = { id: fresh.id, updatedAt: fresh.updatedAt?.toISO() ?? null }
      return { status: 200, body: { item }, moved: outcome }
    })

    if (result.moved) {
      await AuditService.logFromContext(ctx, {
        action: 'course.content.move',
        resourceType: 'CourseContent',
        resourceId: content.id,
        metadata: {
          courseId: course.id,
          fromModuleId: result.moved.fromParentId,
          toModuleId: result.moved.toParentId,
          position: result.moved.position,
        },
      })
    }

    return response.status(result.status).json(result.body)
  }

  /**
   * Reorder content items
   */
  async reorderContents({ request, params, response, session, bouncer }: HttpContext) {
    const module = await CourseModule.query()
      .where('id', params.moduleId)
      .preload('course')
      .firstOrFail()

    await bouncer.with('CoursePolicy').authorize('edit', module.course)

    const payload = await request.validateUsing(reorderContentsValidator)

    // Ids outside this module match no row and are ignored
    await db.transaction(async (trx) => {
      for (const item of payload.contents) {
        // update() bypasses the hide-trashed hooks: keep a trashed row's restore position
        await CourseContent.query({ client: trx })
          .where('id', item.id)
          .where('module_id', module.id)
          .whereNull('course_contents.deleted_at')
          .update({ order: item.order })
      }
    })

    session.flash('success', 'Contenu réordonné avec succès')
    return response.redirect().back()
  }

  // ==================== PROGRESS TRACKING ====================

  /**
   * Update user progress on content
   */
  async updateProgress({ request, params, auth, response, bouncer }: HttpContext) {
    const user = auth.user!
    const content = await CourseContent.query()
      .where('id', params.contentId)
      .preload('module', (query) => query.preload('course'))
      .firstOrFail()

    await bouncer.with('CoursePolicy').authorize('learn', content.module.course)

    const progress = await ContentProgress.getOrCreate(user.id, content.id)
    const payload = await request.validateUsing(updateProgressValidator)

    if (payload.status === 'completed') {
      await progress.markAsCompleted()
    } else if (payload.status === 'in_progress') {
      await progress.markAsStarted()
    }

    if (payload.timeSpent) {
      await progress.addTimeSpent(payload.timeSpent)
    }

    return response.json({
      success: true,
      progress: progress.serialize(),
    })
  }

  /**
   * Mark content as complete
   */
  async markComplete({ params, auth, response, session, bouncer }: HttpContext) {
    const user = auth.user!
    const content = await CourseContent.query()
      .where('id', params.contentId)
      .preload('module', (query) => query.preload('course'))
      .firstOrFail()

    await bouncer.with('CoursePolicy').authorize('learn', content.module.course)

    const progress = await ContentProgress.getOrCreate(user.id, content.id)
    await progress.markAsCompleted()

    session.flash('success', 'Marqué comme terminé')
    return response.redirect().back()
  }

  /**
   * Get user's overall course progress
   */
  async getCourseProgress({ params, auth, response, bouncer }: HttpContext) {
    const user = auth.user!
    const course = await Course.query()
      .where('id', params.id)
      .preload('modules', (moduleQuery) => {
        // Sub-sections are counted through `children`
        moduleQuery
          .whereNull('parent_id')
          .preload('contents')
          .preload('children', (childQuery) => {
            childQuery.preload('contents')
          })
      })
      .firstOrFail()

    await bouncer.with('CoursePolicy').authorize('learn', course)

    // Get all content IDs
    const allContentIds: number[] = []
    course.modules.forEach((module) => {
      module.contents.forEach((content) => allContentIds.push(content.id))
      module.children.forEach((child) => {
        child.contents.forEach((content) => allContentIds.push(content.id))
      })
    })

    const totalContents = allContentIds.length
    const completedProgress = await ContentProgress.query()
      .where('user_id', user.id)
      .whereIn('content_id', allContentIds)
      .where('status', 'completed')

    const completedCount = completedProgress.length
    const progressPercentage =
      totalContents > 0 ? Math.round((completedCount / totalContents) * 100) : 0

    return response.json({
      totalContents,
      completedCount,
      progressPercentage,
    })
  }
}
