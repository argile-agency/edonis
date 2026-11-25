---
phase: 06-page-content
plan: 02
subsystem: database, admin-settings
tags: [migrations, app-settings, image-cap, mysql]
requires: []
provides:
  - course_contents.show_description (D-06)
  - app_settings.page_image_max_mb (D-14/D-23, default 5)
  - course_image_uploads staging table (D-16)
  - MEDIUMTEXT course_contents.content on MySQL/MariaDB (Pitfall 5)
  - imageMaxMb(course) and IMAGE_CAP_RANGE in app/helpers/image_cap.ts
  - « Fichiers » tab in /admin/settings (PUT /admin/settings/files)
affects: [06-09, 06-15, page image upload plans]
tech-stack:
  added: []
  patterns: [one VineJS validator per settings tab, guarded engine-specific migration down()]
key-files:
  created:
    - database/migrations/1793800000001_add_show_description_to_course_contents_table.ts
    - database/migrations/1793800000002_add_page_image_max_mb_to_app_settings_table.ts
    - database/migrations/1793800000003_create_course_image_uploads_table.ts
    - database/migrations/1793800000004_widen_course_contents_content_on_mysql.ts
    - app/helpers/image_cap.ts
    - tests/functional/page_schema.spec.ts
  modified:
    - app/models/course_content.ts
    - app/models/app_setting.ts
    - app/validators/app_setting.ts
    - app/controllers/app_settings_controller.ts
    - inertia/pages/admin/settings.tsx
    - start/routes.ts
    - tests/functional/app_settings.spec.ts
    - tests/unit/app_setting_validator.spec.ts
decisions:
  - "Image cap error copy is « Saisissez un nombre entier entre 1 et 20. » (D-23 range; UI-SPEC S10 '1 et 50' was stale)"
  - "course_image_uploads has no user column: no GDPR export/anonymisation change"
metrics:
  duration: ~35min
  completed: 2026-11-24
  tasks: 2
  files: 14
requirements: [PAGE-01, PAGE-03]
---

# Phase 6 Plan 02: Page schema and platform image cap Summary

Four reversible cross-engine migrations (show_description flag, page_image_max_mb platform cap, course_image_uploads staging table, and MEDIUMTEXT widening on MySQL only), plus the `imageMaxMb(course)` helper and an admin « Fichiers » tab that sets the cap between 1 and 20 Mo, with an audit entry for each change.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1. Migrations, model fields, image_cap helper | 38c0045 (+ f648d75 lint fix) | migrate / full rollback / re-migrate OK on SQLite; page_schema.spec 4/4 |
| 2. « Fichiers » tab | a3f129a | unit validator spec 32/32, functional app_settings spec 35/35 |

## Notes

- **GDPR:** `course_image_uploads` stores only `course_id`, `content_file_id`, `created_at`. It has no personal data, so `AccountController.exportData` and anonymisation are unchanged.
- **MariaDB:** migration 4 (`MODIFY content MEDIUMTEXT`) and its guarded `down()` were not run against MySQL/MariaDB here. That run is still a **manual** phase-gate row (VALIDATION.md). On SQLite and PostgreSQL both methods do nothing.
- `imageMaxMb(_course)` returns the platform value for now. 06-15 will return min(course, platform) without changing any callers.

## Deviations from Plan

**1. [Rule 3 - Blocking] Route tab whitelist**
- `start/routes.ts` limits `:tab` with `/^(appearance|home|access|contact|trash)$/`. Without `files` in that list, PUT /admin/settings/files returned 404. I added `files` to the list. Commit a3f129a.

**2. [Rule 1 - Lint] no-await-expression-member**
- `image_cap.ts` and `page_schema.spec.ts` used `(await x).prop`, which the project ESLint config forbids. I rewrote both. Commit f648d75.

**3. [Rule 1 - Bug] Rollback guard measured characters, not bytes**
- The plan asked for `CHAR_LENGTH(content) > 65535`. MySQL TEXT holds 65,535 **bytes**, so a utf8mb4 body with accented characters could pass that check and still be truncated, or make the ALTER fail, when the column is narrowed. The guard now uses `LENGTH`, which counts bytes on MySQL, as `widen_users_pii_columns` already does. Commit c33c1de. This has not been run on MySQL, since that run is still manual.

**4. Submit button font-bold**
- `SubmitRow` gained an optional `className` prop so that only « Enregistrer la taille maximale » is `font-bold`, as the plan asks. The other tabs are unchanged.

## Verification environment

- Tests ran on the system Node (v24). The fnm Node 22 named in the plan cannot load the `better-sqlite3` build in `node_modules`, which was compiled for NODE_MODULE_VERSION 137.
- The pre-existing `start/limiter.ts` type error only shows with `inertia/tsconfig.json`. `bun run typecheck` (root tsconfig) and `eslint .` both pass.

## Self-Check: PASSED

- All created files exist; commits 38c0045, f648d75, a3f129a, c33c1de are in `git log`.
- Full suites on a private SQLite DB: unit 139/139, functional 427/427.
