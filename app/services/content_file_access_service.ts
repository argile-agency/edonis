import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { extname } from 'node:path'
import type ContentFile from '#models/content_file'
import CourseEnrollment, { type EnrollmentStatus } from '#models/course_enrollment'
import type Course from '#models/course'
import type CourseContent from '#models/course_content'
import type User from '#models/user'

/** Enrollment statuses that grant access to a published course's material */
const ACCESS_ENROLLMENT_STATUSES: readonly EnrollmentStatus[] = ['active', 'completed']

type Bouncer = HttpContext['bouncer']

/**
 * Who may read a stored content file. Shared by file downloads and page
 * images so the rules live in one place.
 *
 * Authorized when the user is an admin, or for at least one course content
 * referencing the file:
 * - the user is course staff (owner or course_permission >= view), or
 * - the course is published and the user is enrolled (active/completed),
 *   or the course is archived and the enrollment is completed, and the
 *   content, its module and every ancestor module are published and
 *   currently available. Draft courses are staff-only.
 * Files not linked to any content are admin-only.
 */
export default class ContentFileAccessService {
  /**
   * Returns the download filename when the user may download the file, or
   * null when access is denied. The filename comes from the pivot row of the
   * first content (by id) that grants access, so a user only ever sees the
   * name used in a course they can access, never another course's name.
   */
  async authorizedFilename(
    user: User,
    file: ContentFile,
    bouncer: Bouncer
  ): Promise<string | null> {
    const contents = await this.contentsOf(file)

    if (contents.length === 0) {
      return (await bouncer.with('CoursePolicy').allows('administer'))
        ? this.fallbackFilename(file)
        : null
    }

    const content = await this.grantingContent(user, contents, bouncer)
    return content ? this.pivotFilename(content, file) : null
  }

  /**
   * Page image of `course` (D-16): readable when (a) it is attached to a
   * content of this course and the download rules pass for that content, or
   * (b) the user is staff of the course and the image is staged for it
   * (uploaded in the editor, not yet saved into a content).
   */
  async canViewCourseImage(
    user: User,
    course: Course,
    file: ContentFile,
    bouncer: Bouncer
  ): Promise<boolean> {
    const contents = await this.contentsOf(file, course.id)
    if (contents.length > 0 && (await this.grantingContent(user, contents, bouncer))) {
      return true
    }

    if (!(await bouncer.with('CoursePolicy').allows('viewAsStaff', course))) {
      return false
    }
    const staged = await db
      .from('course_image_uploads')
      .where('course_id', course.id)
      .where('content_file_id', file.id)
      .first()
    return Boolean(staged)
  }

  private contentsOf(file: ContentFile, courseId?: number) {
    const query = file
      .related('contents')
      .query()
      .preload('module', (moduleQuery) => moduleQuery.preload('course'))
      .orderBy('course_contents.id', 'asc')
    if (courseId !== undefined) {
      query.whereHas('module', (moduleQuery) => moduleQuery.where('course_id', courseId))
    }
    return query
  }

  /** First content (in the given order) that grants the user access, or null */
  private async grantingContent(
    user: User,
    contents: CourseContent[],
    bouncer: Bouncer
  ): Promise<CourseContent | null> {
    const policy = bouncer.with('CoursePolicy')

    if (await policy.allows('administer')) {
      return contents[0] ?? null
    }

    // Per-course memo: several contents of one course may share the file
    const staffByCourse = new Map<number, boolean>()
    const enrolledByCourse = new Map<number, boolean>()

    for (const content of contents) {
      const course = content.module.course

      if (!staffByCourse.has(course.id)) {
        staffByCourse.set(course.id, await policy.allows('viewAsStaff', course))
      }
      if (staffByCourse.get(course.id)) {
        return content
      }

      const allowedStatuses = this.learnerEnrollmentStatuses(course)
      if (allowedStatuses.length === 0 || !(await this.isVisibleToLearners(content))) {
        continue
      }

      if (!enrolledByCourse.has(course.id)) {
        const enrollment = await CourseEnrollment.query()
          .where('course_id', course.id)
          .where('user_id', user.id)
          .whereIn('status', allowedStatuses)
          .first()
        enrolledByCourse.set(course.id, enrollment !== null)
      }
      if (enrolledByCourse.get(course.id)) {
        return content
      }
    }

    return null
  }

  private pivotFilename(content: CourseContent, file: ContentFile): string {
    const name: unknown = content.$extras.pivot_filename
    return typeof name === 'string' && name.length > 0 ? name : this.fallbackFilename(file)
  }

  /** Name for files with no attachment metadata (orphans, admin-only) */
  private fallbackFilename(file: ContentFile): string {
    return `file-${file.id}${extname(file.storagePath)}`
  }

  /**
   * Enrollment statuses that grant learner access given the course status:
   * - published: active or completed enrollments
   * - archived: completed enrollments only (alumni keep their material)
   * - draft (or anything else): nobody but staff
   */
  private learnerEnrollmentStatuses(course: Course): EnrollmentStatus[] {
    if (course.isPublished()) {
      return [...ACCESS_ENROLLMENT_STATUSES]
    }
    if (course.isArchived()) {
      return ['completed']
    }
    return []
  }

  /**
   * Content is visible to learners when it is available and its module and
   * every ancestor module are available (an unpublished parent hides its
   * whole subtree, as in the learner player).
   */
  private async isVisibleToLearners(content: CourseContent): Promise<boolean> {
    return content.isAvailable() && (await content.module.isEffectivelyAvailable())
  }
}
