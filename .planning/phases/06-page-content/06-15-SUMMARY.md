---
phase: 06-page-content
plan: 15
subsystem: courses / page images
tags: [image-cap, course-settings, D-14, PAGE-03]
requires: [06-02, 06-05, 06-13]
provides: [courses.image_max_mb, platformImageMaxMb helper, two-level image cap]
affects: [PageImagesController.store, learn(), PageContentsController props (all via imageMaxMb(course))]
tech-stack:
  added: []
  patterns: [VineJS withMetaData rule against a runtime bound]
key-files:
  created:
    - database/migrations/1793800000005_add_image_max_mb_to_courses_table.ts
    - tests/functional/course_image_cap.spec.ts
  modified:
    - app/models/course.ts
    - app/validators/course.ts
    - app/controllers/courses_controller.ts
    - app/helpers/image_cap.ts
    - inertia/pages/courses/edit.tsx
    - docs/PAGE_CONTENT.md
decisions:
  - "Effective cap = Math.min(course.imageMaxMb ?? platform, platform); course values are never rewritten when the platform cap drops"
  - "updateCourseValidator now needs meta { platformMax }; both callers (update, admin updateSettings) pass it via platformImageMaxMb()"
metrics:
  duration: ~25 min
  completed: 2026-11-25
---

# Phase 06 Plan 15: Per-course image cap Summary

Course editors can set « Taille maximale des images (Mo) » in `/courses/:id/edit`. Empty means the platform cap applies, and a value above the platform cap is refused with « La limite ne peut pas dépasser N Mo, celle de la plateforme. » The cap that applies is `min(course, platform)`, so every existing caller of `imageMaxMb(course)` picks it up with no change.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| T1 column, validation, effective cap | 4be92c0, 4d23802 | migration (reversible, nullable unsigned int), model column, validator rule with meta, `edit` prop `platformImageMaxMb`, 4 functional tests |
| T2 settings field and docs | 3621b66 | field before « Tags » (w-24, min 1, max platform, help and error linked through `aria-describedby`), « two levels » paragraph in docs/PAGE_CONTENT.md |

## Deviations from Plan

**1. [Rule 1 - Lint] One helper for the platform cap**
- Found during: Task 2 lint run
- Issue: inline `(await AppSetting.getOrCreateActive()).pageImageMaxMb` broke `unicorn/no-await-expression-member`, and the spec shadowed `imageMaxMb`.
- Fix: added an exported `platformImageMaxMb()` to `app/helpers/image_cap.ts` and used it in `imageMaxMb`, `edit`, `update` and `updateSettings`. Renamed the test variable.
- Commit: 4d23802

**2. [Rule 3] Admin `updateSettings` also uses `updateCourseValidator`.** It now passes the same meta. Its form does not send `imageMaxMb`, so it leaves the value unchanged.

Tests ran on Node 24 with the private DB/port from the orchestrator instead of the plan's Node 22/port 3615 setup.

## Verification

- migrate, then rollback, then re-migrate on SQLite: OK
- `course_image_cap` + `page_images` specs: 17/17
- `node ace test unit functional`: 641/641 (baseline 637 plus 4 new)
- typecheck, lint, check:debt, build: exit 0
- No browser spec covers `/courses/:id/edit`, so no browser specs were run.

## Post-deploy

One migration: `node ace migration:run --force`.

## Self-Check: PASSED
