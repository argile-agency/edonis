---
phase: 03-complete-stubbed-features
plan: 03
subsystem: evaluations
tags: [evaluations, grading, authorization, listing, inertia]
requires:
  - 03-01 (scopeGradableCourses, CoursePolicy.viewEvaluations, createAssignment/createSubmission factories)
provides:
  - GET /evaluations real listing (EVAL-01/02/03)
  - evaluationIndexQueryValidator
affects:
  - app/controllers/evaluations_controller.ts
  - inertia/pages/evaluations/index.tsx
tech-stack:
  added: []
  patterns:
    - counters from scoped.clone() built before filters (GROUP BY status, $extras.total)
    - grouped trashed-section clause (whereNull OR NOT IN) like hideTrashedSections
    - explicit row DTO, no serialize()
key-files:
  created:
    - tests/functional/evaluations.spec.ts
  modified:
    - app/validators/listing.ts
    - app/controllers/evaluations_controller.ts
    - inertia/pages/evaluations/index.tsx
decisions:
  - "D-01: counters cover the whole gradable scope; course/assignment filters and the page never change them (research A2 resolved by D-01)"
  - "A3: only published assignments are in scope, matching the gradebook"
  - "Assignments of a trashed section are excluded from list, counters and filter options; assignments with no section stay"
  - "Multiple attempts are separate rows and are counted separately"
metrics:
  duration: ~25min
  completed: 2026-11-26
  tasks: 2
  files: 4
---

# Phase 3 Plan 03: Evaluations listing Summary

`/evaluations` now lists `submitted` submissions of the user's gradable courses (owned or edit/manage, admins unrestricted), oldest first, 20 per page, with course/assignment filters, four sorts, scope-wide counters, and a link per row to `/grades/courses/:id`.

## What was built

- **Validator** `evaluationIndexQueryValidator` (`app/validators/listing.ts`): `page`, `courseId`, `assignmentId`, `sort` enum (`submitted_at|student|assignment`), `direction` enum (`asc|desc`), each mapping `''` to no filter.
- **Controller** `EvaluationsController.index`: `authorize('viewEvaluations')` first (403 `errors/forbidden` for students and for managers/teachers without a gradable course), then `scopeGradableCourses`. A gradable-assignments subquery keeps published assignments of scoped courses, minus those in a trashed section (grouped `whereNull OR NOT IN`, `// trash-ok` on the `db.from('course_modules')` line). The counters come from the unfiltered scoped query: pending = submitted, graded = graded + returned, total = pending + graded, drafts excluded. The list is a clone with the filters applied, `status = submitted`, a fixed-column sort plus `submissions.id` as tie-breaker, `paginate(page, 20)` and `baseUrl('/evaluations')`. Rows are an explicit DTO (student id/fullName/email, assignment id/title, course id/title/code, ISO `submittedAt`, boolean `isLate`, `attemptNumber`). The filter options are the scoped courses and the gradable assignments.
- **Page** `inertia/pages/evaluations/index.tsx`: uses `AppLayout width="wide"` and props typed through `ComponentProps<typeof AppLayout>` (no `any`). The stats cards stay. There are three labelled Selects (`filter-course`, `filter-assignment`, `filter-sort`); changing the course resets the assignment. The table has columns Étudiant/e-mail, Devoir, Cours, Remis le, Statut (En retard / À corriger) and a link "Ouvrir le carnet de notes" with a visually hidden suffix (student, assignment, attempt) so every link text is unique. Numbered pagination uses `aria-current`. The empty state is kept and the placeholder Alert is gone.
- **Spec** `tests/functional/evaluations.spec.ts`: 16 tests covering access (guest, student, manager without a course, view-only teacher, teacher without a course), scope (owner, edit/manage co-instructors, other teacher, admin, edit manager, owner manager), no leak through foreign filters, status/unpublished rules, counters plus pagination (22/3/25, 20 + 2 rows), filters leaving the counters unchanged, the 4 sort orders, empty/invalid query strings, the DTO without PII, the trashed section, and EVAL-03 gradebook openability (`isInstructor === true`).

## Behaviour notes (for the record)

- **D-01 counters**: computed over the user's whole gradable scope. The course and assignment filters and the page never change them; only `submissions.meta.total` follows the filters.
- **A3**: unpublished assignments are neither listed nor counted.
- **Multiple attempts**: every attempt is a separate submission, so each is its own row and is counted separately.
- **D-07 known limit**: a submission from a student who has since been unenrolled still appears, and its link opens a gradebook that no longer lists that student.

## Verification

- `bun run typecheck`, `bun run lint`, `bun run check:debt`: exit 0.
- `node ace test functional --files evaluations.spec.ts --files grades.spec.ts`: 24/24.
- Full `node ace test unit functional`: 696/696 passed (private SQLite DB, port 3603).
- `start/routes.ts` unchanged, so `route_guard.spec.ts` lists needed no update (it passed in the full run).

## Commits

- `ade8231` feat(evaluations): list submissions awaiting grading with scoped counters and filters
- `9f1d5e0` feat(evaluations): show filterable evaluations list linking to the gradebook

## Deviations from Plan

- Environment (orchestrator instructions): the tests ran on default Node v24 with `DB_FILENAME=./tmp/w303.sqlite3 PORT=3603 CONTENT_STORAGE_PATH=./tmp/storage-303` instead of the plan's Node 22 / port 3433 / `test-03-03.sqlite3`.
- The sort Select shows `sort:direction` pairs. A URL-only combination such as `student:desc` is still honoured by the server but shows no selected option in the Select.

Otherwise the plan was executed as written.

## TDD Gate Compliance

The spec was written first and run RED against the stub (15 failed, 1 passed: the guest redirect), then made GREEN. The test and implementation share the single commit the plan prescribes (`ade8231`), so there is no separate `test(...)` commit.

## Known Stubs

None.

## Self-Check: PASSED

- Files exist: app/validators/listing.ts, app/controllers/evaluations_controller.ts, tests/functional/evaluations.spec.ts, inertia/pages/evaluations/index.tsx
- Commits exist: ade8231, 9f1d5e0
