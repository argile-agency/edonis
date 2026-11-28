---
phase: 03-complete-stubbed-features
plan: 06
status: complete
checkpoint: approved 2026-11-28
subsystem: dashboard, seeders, accessibility
tags: [dashboard, evaluations, seed, a11y, axe]
requires: [03-01, 03-03, 03-04, 03-05]
provides:
  - demo submissions to grade for teacher@edonis.test (2 submitted, 1 graded) via student_enrollment_seeder
  - axe critical/serious coverage of /evaluations and /contact
  - canViewEvaluations dashboard prop from CoursePolicy.viewEvaluations gating both Évaluations cards
affects: []
tech-stack:
  added: []
  patterns: [dashboard card gated by the same policy action as the page it links to]
key-files:
  created:
    - tests/functional/dashboard.spec.ts
  modified:
    - database/seeders/student_enrollment_seeder.ts
    - tests/browser/accessibility.spec.ts
    - app/controllers/dashboard_controller.ts
    - inertia/pages/dashboard.tsx
    - .planning/phases/03-complete-stubbed-features/03-HUMAN-UAT.md
decisions:
  - Manager and teacher Évaluations cards both read « Travaux à corriger dans mes cours » (no global view D-03, no grade entry D-07)
  - Welcome box keeps only « Ce tableau de bord sera enrichi au fur et à mesure du développement. »
  - Seeder grants teacher@edonis.test an `edit` permission on the student's first course when it owns none of them; the student is never enrolled in an extra course
metrics:
  duration: ~35min
  completed: 2026-11-28
---

# Phase 03 Plan 06: Seeded grading data, axe coverage and policy-gated dashboard cards Summary

Seeded teacher now sees two pending submissions on /evaluations, the two new pages are in the axe suite, and the dashboard Évaluations cards appear only when `CoursePolicy.viewEvaluations` allows the page, with wording that promises no global view or future module.

## Status: COMPLETE, checkpoint approved

Tasks 1 and 2 are done and committed. Task 3 (`checkpoint:human-verify`, French owner walkthrough) has not been answered. User answer: _pending_ (to be recorded verbatim here).

If the answer is « refusé »: `git revert --no-edit 99580c1`, then the full functional suite on a fresh DB must exit 0, and `grep -c "canViewEvaluations &&" inertia/pages/dashboard.tsx` must be `1`.

## Commits

| Task | Commit | Message |
|------|--------|---------|
| 1 | f926e29 | test(a11y): seed submissions to grade and cover evaluations and contact pages |
| 2 A (D-03, locked) | 13ccc5f | feat(dashboard): show the evaluations card to managers only on their own courses |
| 2 B (OQ1, revertable) | 99580c1 | feat(dashboard): hide the evaluations card from teachers without a gradable course |

## Verification

- Task 1 verify: typecheck, lint, grep checks, `db:seed` run twice on a throwaway DB, scalar = `2,1,3` (no duplicate).
- Task 2 verify: typecheck, lint, check:debt, `canViewEvaluations &&` x2, no « Superviser les évaluations » / « bientôt » / « Corriger les devoirs », « Travaux à corriger dans mes cours » x2, « Superviser les cours » kept; dashboard + evaluations specs 22/22.
- Full unit + functional: 710 passed.
- `bun run build`: exit 0. Phase prettier gate (explicit file list): exit 0.
- Browser, local run (Node 24, PORT=3607, seeded private SQLite DB): `accessibility.spec.ts` 15/15 after Task 1; full browser suite 110/110 after Task 2. The e2e CI workflow remains the authoritative run; tracked in 03-HUMAN-UAT.md test 3.

## Deviations from Plan

- [Environment] Used default Node 24 and PORT=3607 / `tmp/w306.sqlite3` instead of the plan's fnm Node 22 / PORT=3436 / `test-03-06.sqlite3`, per the orchestrator's environment rules.
- [Environment] A functional run against the browser-seeded DB hung in the japa teardown (`migration:reset` failed on the seeded DB, then the process spun). Re-ran on a freshly migrated DB; all passed. Not a code issue.

Otherwise none: plan executed as written.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: tests/functional/dashboard.spec.ts, database/seeders/student_enrollment_seeder.ts, tests/browser/accessibility.spec.ts
- FOUND commits: f926e29, 13ccc5f, 99580c1

## Owner answer (Task 3)
Verbatim, 2026-11-28: « approved ». The teacher-card hiding (99580c1) is kept.
