---
phase: 03-complete-stubbed-features
plan: 01
subsystem: authorization
tags: [evaluations, policy, bouncer, tests]
requires: []
provides:
  - CoursePolicy.viewEvaluations
  - scopeGradableCourses
  - createAssignment / createSubmission test factories
affects: [03-03, 03-05, 03-06]
tech-stack:
  added: []
  patterns: [single scoping helper with admin-only early return and one grouped OR clause]
key-files:
  created: []
  modified:
    - app/policies/course_policy.ts
    - tests/functional/helpers/factories.ts
    - tests/functional/authorization.spec.ts
decisions:
  - "scopeGradableCourses is unrestricted for admins only; every other role (managers included) is scoped to owned + edit/manage courses (D-03 revised)"
  - "viewEvaluations has no role check: it is true when the gradable scope returns at least one course (D-04)"
metrics:
  duration: ~15min
  completed: 2026-11-26
  tasks: 1
  files: 3
---

# Phase 3 Plan 01: Evaluations authorization foundation Summary

`CoursePolicy.viewEvaluations` plus `scopeGradableCourses` (owned or edit/manage courses, admin-only bypass, matching `Course.hasPermission(user.id, 'edit')`), with `createAssignment` / `createSubmission` test factories and matrix tests.

## What was built

- `app/policies/course_policy.ts`:
  - `scopeGradableCourses(query, user)`: admins return early; otherwise one grouped clause `instructor_id = user.id OR whereHas('permissions', user_id = user.id AND permission_level IN ('edit','manage'))`. No role branch.
  - `viewEvaluations(user)` (resource-less): scoped `Course.query().select('id').first() !== null`. Admins pass via `before`.
  - `before`, `viewGradebook` and `viewGradebookAsInstructor` were **not modified** (the policy diff has additions only; the sed-range gates all return 0).
- `tests/functional/helpers/factories.ts`: `createAssignment(course, overrides)` (published by default, unique title) and `createSubmission(assignment, student, overrides)` (`submitted`, `submittedAt` now, attempt 1).
- `tests/functional/authorization.spec.ts`: three new tests: the `viewEvaluations` matrix (admin, manager with no course / owning / edit, teacher owner / edit / manage / view / none, student, student with edit), the `scopeGradableCourses` matrix (including a manager owning A + edit on B seeing exactly A and B, a manager with no course seeing none, and agreement with `hasPermission(..., 'edit')`), and the grouped-OR test.

## Commits

- `ae62fbb` feat(evaluations): add viewEvaluations policy and gradable course scope

## Verification

- `bun run typecheck`, `bun run lint`, `bun run check:debt`: exit 0
- `authorization.spec.ts`: 16 passed
- Full `node ace test unit functional`: 668 passed (private DB `tmp/w301.sqlite3`, port 3601, removed afterwards)

## Deviations from Plan

- Environment: ran under the default Node 24 with `DB_FILENAME=./tmp/w301.sqlite3 PORT=3601` instead of the plan's Node 22 / port 3431 / `test-03-01.sqlite3`, as instructed by the orchestrator.
- TDD: implementation and tests landed in the single commit the plan specifies (no separate RED commit).

Otherwise, the plan was executed as written.

## Self-Check: PASSED

- Files modified exist; commit `ae62fbb` present in `git log`.
