import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import Assignment from '#models/assignment'
import Course from '#models/course'
import Submission from '#models/submission'
import { scopeGradableCourses } from '#policies/course_policy'
import { evaluationIndexQueryValidator } from '#validators/listing'

export default class EvaluationsController {
  /**
   * Liste des soumissions à corriger (EVAL-01/02/03).
   *
   * - D-04 : refus (page 403) si l'utilisateur n'a aucun cours notable.
   * - D-02/D-03 : périmètre = cours possédés ou en edit/manage (`scopeGradableCourses`),
   *   sans restriction pour les admins seulement ; devoirs publiés hors sections à la corbeille.
   * - D-01 : compteurs sur tout ce périmètre, indépendants des filtres et de la page
   *   (en attente = submitted, corrigées = graded + returned, brouillons exclus).
   * - D-05/D-06 : plus anciennes d'abord, 20 par page, filtres cours/devoir et tris validés.
   * - D-07 : chaque ligne porte l'id du cours pour ouvrir /grades/courses/:id.
   */
  async index({ auth, bouncer, request, inertia }: HttpContext) {
    await bouncer.with('CoursePolicy').authorize('viewEvaluations')
    const q = await request.validateUsing(evaluationIndexQueryValidator)
    const user = auth.user!

    const courses = Course.query()
    await scopeGradableCourses(courses, user)

    // Same rule as hideTrashedSections in grades_controller; grouped so it cannot escape the scope.
    const trashedSections = db.from('course_modules') // trash-ok: hides assignments of trashed sections, like the gradebook
    trashedSections.whereNotNull('deleted_at').select('id')
    const gradableAssignments = () =>
      Assignment.query()
        .where('assignments.is_published', true)
        .whereIn('assignments.course_id', courses.clone().select('id'))
        .where((a) =>
          a
            .whereNull('assignments.module_id')
            .orWhereNotIn('assignments.module_id', trashedSections)
        )

    const scoped = Submission.query()
      .whereNot('submissions.status', 'draft')
      .whereIn('submissions.assignment_id', gradableAssignments().select('assignments.id'))

    const stats = { total: 0, pending: 0, graded: 0 }
    const counts = await scoped
      .clone()
      .select('submissions.status')
      .count('* as total')
      .groupBy('submissions.status')
    for (const r of counts) {
      const n = Number(r.$extras.total)
      if (r.status === 'submitted') stats.pending += n
      else stats.graded += n
    }
    stats.total = stats.pending + stats.graded

    const list = scoped.clone().where('submissions.status', 'submitted').select('submissions.*')
    if (q.courseId) {
      list.whereIn(
        'submissions.assignment_id',
        Assignment.query().where('course_id', q.courseId).select('id')
      )
    }
    if (q.assignmentId) list.where('submissions.assignment_id', q.assignmentId)

    const direction = q.direction ?? 'asc'
    if (q.sort === 'student') {
      list.join('users', 'users.id', 'submissions.student_id').orderBy('users.full_name', direction)
    } else if (q.sort === 'assignment') {
      list
        .join('assignments', 'assignments.id', 'submissions.assignment_id')
        .orderBy('assignments.title', direction)
    } else {
      list.orderBy('submissions.submitted_at', direction)
    }

    const paginator = await list
      .orderBy('submissions.id', 'asc')
      .preload('student')
      .preload('assignment', (a) => a.preload('course'))
      .paginate(q.page ?? 1, 20)
    const kept = Object.fromEntries(
      Object.entries({
        courseId: q.courseId,
        assignmentId: q.assignmentId,
        sort: q.sort,
        direction: q.direction,
      }).filter(([, v]) => v !== null && v !== undefined)
    )
    paginator.baseUrl('/evaluations').queryString(kept)

    // Explicit DTO: never serialize users or courses (decrypted PII).
    const data = paginator.all().map((s) => ({
      id: s.id,
      submittedAt: s.submittedAt?.toISO() ?? null,
      isLate: Boolean(s.isLate),
      attemptNumber: s.attemptNumber,
      student: { id: s.student.id, fullName: s.student.fullName, email: s.student.email },
      assignment: { id: s.assignment.id, title: s.assignment.title },
      course: {
        id: s.assignment.course.id,
        title: s.assignment.course.title,
        code: s.assignment.course.code,
      },
    }))

    const courseRows = await courses.clone().select('id', 'title', 'code').orderBy('title')
    const assignmentRows = await gradableAssignments()
      .select('assignments.id', 'assignments.title', 'assignments.course_id')
      .orderBy('assignments.title')

    return inertia.render('evaluations/index', {
      submissions: { data, meta: paginator.getMeta() },
      stats,
      filters: {
        courseId: q.courseId ?? null,
        assignmentId: q.assignmentId ?? null,
        sort: q.sort ?? 'submitted_at',
        direction,
      },
      courses: courseRows.map((c) => ({ id: c.id, title: c.title, code: c.code })),
      assignments: assignmentRows.map((a) => ({ id: a.id, title: a.title, courseId: a.courseId })),
    })
  }
}
