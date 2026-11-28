# Deferred items, Phase 3.1

- **Enrolment methods and groups pages return 500 (found in 03.1-01, pre-existing at base `8ec5454`).** `app/controllers/courses_controller.ts` renders `courses/enrollment-methods` (line 348) and `courses/groups` (line 463), but the pages live at `inertia/pages/courses/enrollment/methods.tsx` and `groups.tsx`, so Inertia SSR cannot resolve the component (`Cannot read properties of undefined (reading 'default')`). No browser spec visits `/courses/:id/enrollment-methods` or `/courses/:id/groups`. The merge plans that touch methods/groups have no rendered « before » to compare against until the render names are fixed.

- 2026-11-28: enrolment methods and groups 500 fixed (render paths) in the commit after 685a395; guarded by tests/unit/inertia_pages.spec.ts. Still open: `admin/categories/edit` page was never built (linked from the categories list, 500 since 2025-11-16) — listed as KNOWN_MISSING in that spec.
