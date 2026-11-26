import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { DateTime } from 'luxon'
import type { ModelAttributes } from '@adonisjs/lucid/types/model'
import Course from '#models/course'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import { depthOf, subtreeHeight, wouldCreateCycle } from '../helpers/category_tree.js'
import { inclusiveEnd } from '../helpers/date_shift.js'

/**
 * Structural moves of a course (sections and contents), shared by the builder
 * move endpoints and the bulk move. Callers own the transaction, the
 * course-row lock and the conflict-token check; this service only checks the
 * destination and rewrites the order of the touched sibling lists.
 */

// 0-based: root = 0, sub-section = 1 (D-02: 2 levels)
export const MAX_SECTION_DEPTH = 1

/** A parent or destination outside the course, the section itself, or one of its descendants. */
export const PARENT_ERROR = 'Module parent invalide.'
export const DEPTH_ERROR = 'Profondeur maximale : 2 niveaux.'
export const CONFLICT_ERROR = 'Cet élément a été modifié par un autre enseignant.'

export type MoveOutcome =
  | { ok: true; fromParentId: number | null; toParentId: number | null; position: number }
  | { ok: false; code: 'E_INVALID_DESTINATION' | 'E_DEPTH'; message: string }

const INVALID_DESTINATION: MoveOutcome = {
  ok: false,
  code: 'E_INVALID_DESTINATION',
  message: PARENT_ERROR,
}
const TOO_DEEP: MoveOutcome = { ok: false, code: 'E_DEPTH', message: DEPTH_ERROR }

/** One sibling list: the contents of a section, or the sections under a parent (null = roots). */
export type SiblingScope =
  | { model: typeof CourseContent; moduleId: number }
  | { model: typeof CourseModule; courseId: number; parentId: number | null }

/** `moduleId` with its sub-sections stays within MAX_SECTION_DEPTH under `parentId` (null = root). */
function fits(parentById: Map<number, number | null>, moduleId: number, parentId: number | null) {
  const depth = parentId === null ? 0 : depthOf(parentById, parentId) + 1
  return depth + subtreeHeight(parentById, moduleId) <= MAX_SECTION_DEPTH
}

/**
 * Conflict token check: the stored `updated_at` and the client's ISO token
 * match to the second (SQLite and MySQL store seconds only). Both null match;
 * an unparseable token never matches.
 *
 * shortcut: same-second writes by two users are not detected; switch to a lock_version column if that ever matters
 */
export function sameSecond(stored: DateTime | null, expected: string | null): boolean {
  if (stored === null || expected === null) return stored === expected
  const parsed = DateTime.fromISO(expected)
  return parsed.isValid && parsed.toUnixInteger() === stored.toUnixInteger()
}

/**
 * Re-read a content row inside `trx`, row-locked where the engine supports it, so the
 * `updatedAt` conflict check and the write that follows see the same row (SQLite
 * serialises writers already and knex only warns on `forUpdate` there).
 */
export async function lockedContent(trx: TransactionClientContract, id: number) {
  const sqlite = ['sqlite3', 'better-sqlite3', 'libsql'].includes(trx.dialect.name)
  return CourseContent.query({ client: trx })
    .where('id', id)
    .if(!sqlite, (q) => q.forUpdate())
    .firstOrFail()
}

/** A page body that is empty once cleaned (UI-SPEC S3). */
export const EMPTY_PAGE_ERROR = 'Saisissez le contenu de la page.'

export const DATE_ORDER_ERROR = 'La date de fin doit être postérieure à la date de début.'

type Dated = { availableFrom: DateTime | null; availableUntil: DateTime | null }

/**
 * Maps incoming availability dates (undefined = untouched, null = cleared) and
 * checks the resulting range against the stored values. Null when start > end.
 */
export function availability(
  stored: Dated,
  from: Date | null | undefined,
  until: Date | null | undefined
): Partial<Dated> | null {
  const changes: Partial<Dated> = {}
  if (from !== undefined) changes.availableFrom = from ? DateTime.fromJSDate(from) : null
  if (until !== undefined) {
    changes.availableUntil = until ? inclusiveEnd(DateTime.fromJSDate(until)) : null
  }
  const start = from === undefined ? stored.availableFrom : changes.availableFrom
  const end = until === undefined ? stored.availableUntil : changes.availableUntil
  return start && end && start > end ? null : changes
}

/** Attributes of a new content row; `moduleId` and `order` are set by `createContent`. */
export type NewContent = Partial<Omit<ModelAttributes<CourseContent>, 'moduleId'>>

export default class CourseStructureService {
  /**
   * Creates a content at the end of section `moduleId` (or at `attributes.order`).
   * Locks the course row (same lock as moves and deletes: the section cannot vanish
   * or go deeper meanwhile) and refuses a section outside the course or too deep.
   */
  static async createContent(
    trx: TransactionClientContract,
    courseId: number,
    moduleId: number,
    attributes: NewContent
  ): Promise<CourseContent | typeof PARENT_ERROR | typeof DEPTH_ERROR> {
    await Course.query({ client: trx }).where('id', courseId).forUpdate().first()

    const section = await CourseModule.query({ client: trx })
      .where('id', moduleId)
      .where('course_id', courseId)
      .first()
    if (!section) return PARENT_ERROR

    // A legacy third-level section is invisible to learners (D-02)
    if (depthOf(await this.parentMap(trx, courseId), section.id) > MAX_SECTION_DEPTH) {
      return DEPTH_ERROR
    }

    const maxOrderResult = await CourseContent.query({ client: trx })
      .where('module_id', section.id)
      .pojo<{ maxOrder: number | null }>() // trash-ok: max order over trashed rows only leaves a gap
      .max('order as maxOrder')
    const maxOrder = maxOrderResult[0]?.maxOrder ?? null

    return CourseContent.create(
      { ...attributes, moduleId: section.id, order: attributes.order ?? (maxOrder || 0) + 1 },
      { client: trx }
    )
  }

  /**
   * Puts `id` just before `at.before` (null = last) or just after `at.after` in its
   * sibling list, trashed rows included, and writes `order = i + 1` over the whole list.
   * Live and trashed rows share one numbering, so a trashed row keeps its slot and a
   * restore in place lands where it was (CR-01). Returns the order written for `id`.
   */
  static async place(
    trx: TransactionClientContract,
    scope: SiblingScope,
    id: number,
    at: { before: number | null } | { after: number }
  ): Promise<number> {
    const all = await this.scopeRows(trx, scope)
    const rows = all.filter((r) => r.id !== id)
    const anchor = 'after' in at ? at.after : at.before
    const found = anchor === null ? -1 : rows.findIndex((r) => r.id === anchor)
    const index = found === -1 ? rows.length : 'after' in at ? found + 1 : found
    rows.splice(index, 0, { id, order: 0 })
    await this.renumber(trx, rows, scope.model)
    return index + 1
  }

  /** Closes the gaps of a sibling list, trashed rows included, keeping their order. */
  static async compact(trx: TransactionClientContract, scope: SiblingScope): Promise<void> {
    await this.renumber(trx, await this.scopeRows(trx, scope), scope.model)
  }

  /** Whether `moduleId` with its live sub-sections fits under `parentId` (null = root). */
  static async fitsUnder(
    trx: TransactionClientContract,
    courseId: number,
    moduleId: number,
    parentId: number | null
  ): Promise<boolean> {
    return fits(await this.parentMap(trx, courseId), moduleId, parentId)
  }

  /**
   * `rows` is a sibling list in its final display order: writes `order = i + 1`
   * through the query builder (no `updated_at` bump, trashed rows too), only where it changed.
   */
  private static async renumber(
    trx: TransactionClientContract,
    rows: { id: number; order: number }[],
    model: typeof CourseModule | typeof CourseContent
  ): Promise<void> {
    for (const [i, row] of rows.entries()) {
      if (row.order === i + 1) continue
      await trx
        .from(model.table)
        .where('id', row.id)
        .update({ order: i + 1 })
    }
  }

  /**
   * Moves `content` to `position` (0-based, clamped, item excluded) in section
   * `moduleId`, renumbering the destination and, if it changed, the source.
   * Precondition: the caller holds the course-row lock, re-read the row with `trx` and checked its token.
   */
  static async moveContent(
    trx: TransactionClientContract,
    courseId: number,
    content: CourseContent,
    moduleId: number,
    position: number
  ): Promise<MoveOutcome> {
    const dest = await CourseModule.query({ client: trx })
      .where('id', moduleId)
      .where('course_id', courseId)
      .first()
    if (!dest) return INVALID_DESTINATION

    // A section deeper than the limit is invisible to learners (legacy data)
    const parentById = await this.parentMap(trx, courseId)
    if (depthOf(parentById, dest.id) > MAX_SECTION_DEPTH) return TOO_DEEP

    const fromModuleId = content.moduleId
    const siblings = await CourseContent.query({ client: trx })
      .where('module_id', dest.id)
      .whereNot('id', content.id)
      .orderBy('order', 'asc')
      .orderBy('id', 'asc')
    const index = Math.min(position, siblings.length)
    const order = await this.place(trx, { model: CourseContent, moduleId: dest.id }, content.id, {
      before: siblings[index]?.id ?? null,
    })

    content.useTransaction(trx)
    await content.merge({ moduleId: dest.id, order }).save()

    if (fromModuleId !== dest.id) {
      await this.compact(trx, { model: CourseContent, moduleId: fromModuleId })
    }

    return { ok: true, fromParentId: fromModuleId, toParentId: dest.id, position: index }
  }

  /**
   * Moves `module` to `position` (0-based, clamped, item excluded) under
   * `parentId` (null = course root). Same-course and cycle checks run before
   * the depth check, which counts the moved section's own sub-sections.
   * Precondition: the caller holds the course-row lock, re-read the row with `trx` and checked its token.
   */
  static async moveModule(
    trx: TransactionClientContract,
    courseId: number,
    module: CourseModule,
    parentId: number | null,
    position: number
  ): Promise<MoveOutcome> {
    const parentById = await this.parentMap(trx, courseId)
    if (parentId !== null) {
      if (!parentById.has(parentId)) return INVALID_DESTINATION
      if (wouldCreateCycle(parentById, module.id, parentId)) return INVALID_DESTINATION
    }

    if (!fits(parentById, module.id, parentId)) return TOO_DEEP

    const fromParentId = module.parentId
    const siblings = await this.siblingsOf(trx, courseId, parentId, module.id)
    const index = Math.min(position, siblings.length)
    const order = await this.place(trx, { model: CourseModule, courseId, parentId }, module.id, {
      before: siblings[index]?.id ?? null,
    })

    module.useTransaction(trx)
    await module.merge({ parentId, order }).save()

    if (fromParentId !== parentId) {
      await this.compact(trx, { model: CourseModule, courseId, parentId: fromParentId })
    }

    return { ok: true, fromParentId, toParentId: parentId, position: index }
  }

  /** Sections under `parentId` (null = roots) other than `excludeId`, in display order. */
  private static async siblingsOf(
    trx: TransactionClientContract,
    courseId: number,
    parentId: number | null,
    excludeId: number
  ): Promise<CourseModule[]> {
    const query = CourseModule.query({ client: trx })
      .where('course_id', courseId)
      .whereNot('id', excludeId)
    if (parentId === null) {
      query.whereNull('parent_id')
    } else {
      query.where('parent_id', parentId)
    }
    return query.orderBy('order', 'asc').orderBy('id', 'asc')
  }

  /** Every row of the sibling list, trashed ones included (raw query: the model hooks hide them). */
  private static async scopeRows(
    trx: TransactionClientContract,
    scope: SiblingScope
  ): Promise<{ id: number; order: number }[]> {
    const query = trx.from(scope.model.table).select('id', 'order')
    if ('moduleId' in scope) {
      query.where('module_id', scope.moduleId)
    } else {
      // course_id too: other courses also have root sections
      query.where('course_id', scope.courseId)
      if (scope.parentId === null) query.whereNull('parent_id')
      else query.where('parent_id', scope.parentId)
    }
    const rows = await query.orderBy('order', 'asc').orderBy('id', 'asc')
    return rows.map((r) => ({ id: Number(r.id), order: Number(r.order) }))
  }

  /** `id -> parent_id` of every section of the course. */
  private static async parentMap(
    trx: TransactionClientContract,
    courseId: number
  ): Promise<Map<number, number | null>> {
    const modules = await CourseModule.query({ client: trx })
      .where('course_id', courseId)
      .select('id', 'parent_id')
    return new Map(modules.map((m) => [m.id, m.parentId]))
  }
}
