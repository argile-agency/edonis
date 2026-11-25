---
phase: 06-page-content
plan: 09
subsystem: page-content
tags: [page-form, in-place-save, sanitize, images, drafts, learn]
requires:
  - 06-01 sanitizeRich / formatRemoved
  - 06-02 show_description, imageMaxMb
  - 06-06 syncPageImages (5 arguments)
provides:
  - "PageContentsController: create, store, settings, updateSettings"
  - "CourseStructureService.createContent(trx, courseId, moduleId, attributes)"
  - "availability(), DATE_ORDER_ERROR, EMPTY_PAGE_ERROR exported from course_structure_service"
  - "isEmptyRich(html), mergeRemoved(...lists) in app/helpers/rich_html.ts"
  - "PUT /contents/:contentId JSON contract { item, html, removed } for the in-place editor"
  - "/learn props pageSource + imageMaxMb for editors in edit mode; drafts open for editors"
affects: [06-11 page form UI, 06-12 in-place editor, 06-14 rich description]
tech-stack:
  added: []
  patterns: [sanitize then sync images in one transaction, E_VALIDATION_ERROR thrown for a server-side field error]
key-files:
  created:
    - app/controllers/page_contents_controller.ts
    - app/validators/page_content.ts
    - tests/functional/page_content_save.spec.ts
  modified:
    - app/controllers/course_contents_controller.ts
    - app/services/course_structure_service.ts
    - app/validators/course_content.ts
    - app/helpers/rich_html.ts
    - start/routes.ts
decisions:
  - "Every content write path (store, createContent, updateContent) runs sanitizeRich(…, 'page', 'save') on `content`, whatever the content type; pages also run syncPageImages in the same transaction"
  - "pageSource / imageMaxMb on /learn require CoursePolicy.edit AND edit mode on AND a page shown"
  - "The empty-body error on the form is a VineJS E_VALIDATION_ERROR on `content`, so it lands in inputErrorsBag like any field error"
metrics:
  duration: ~45 min
  completed: 2026-11-25
  tasks: 2
  files: 8
requirements: [PAGE-01, PAGE-06, PAGE-07, PAGE-08]
---

# Phase 06 Plan 09: Page save endpoints Summary

The server side of writing a page is in place. The S3 form endpoints create pages and edit their settings. The existing `PUT /contents/:contentId` now saves the page body in place: it sanitizes with the save profile, attaches images in the same transaction and returns the removal report. On `/learn`, editors can open drafts and receive the save-profile source for the editor. A payload with `<script>`, `onerror` and `javascript:` is stored clean and reported with the 3 labels (SC6, save half).

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| T1 form endpoints | 6f24f08 | `CourseStructureService.createContent` extracted (lock, section/depth checks, max order `trash-ok`); `PageContentsController`; 4 routes; 7 tests |
| T2 in-place save + drafts | 8f5f958 | `updateContent`/`createContent` sanitize, empty check, 409 `html`, size limits; `learn` draft access + editor props; 8 tests |
| fix | 485ed21 | builder flash « Contenu mis à jour avec succès » unchanged when nothing was removed |

## Contracts for 06-11 / 06-12

### Routes (builder group: auth + role admin/manager/teacher, then `CoursePolicy.edit`)

| Method | Path | Name |
|---|---|---|
| GET | `/courses/:id/pages/create?section={moduleId}` | `pages.create` |
| POST | `/courses/:id/pages` | `pages.store` |
| GET | `/courses/:id/contents/:contentId/settings` | `contents.settings` |
| PUT | `/courses/:id/contents/:contentId/settings` | `contents.settings.update` |

### `courses/contents/page_form` props

- **create:** `{ mode: 'create', course: { id, title }, section: { id, title }, imageMaxMb }`.
  - A section of another course gives 404; a user without edit rights gets 403.
- **settings:** the same props plus `page: { id, title, description, showDescription, isPublished, availableFrom, availableUntil, completionType, updatedAt }`.
  - Dates are ISO strings or null.
  - A non-page content, or a content of another course, gives 404.

### Store payload (`POST /courses/:id/pages`)

- Fields: `moduleId`, `title`, `description?`, `showDescription?`, `content`, `isPublished?`, `availableFrom?`, `availableUntil?`, `completionType? ('manual'|'view')`, and **`redirectTo` ('course'|'learn'), which is required**.
- Defaults: draft, `manual`, `showDescription false`.
- Field errors (in `inputErrorsBag`):
  - `title`: « Saisissez le nom de la page. »
  - `content`: « Saisissez le contenu de la page. », for a missing body or one that is empty after cleaning; no row is created.
- A `moduleId` outside the course triggers the flash error `PARENT_ERROR`.
- On success, flash `success`: « Page enregistrée. » or « Page enregistrée. {formatRemoved}. ». It then redirects to `/courses/:id` or `/courses/:id/learn?content={id}`.

### Settings payload (`PUT …/settings`)

- Same fields as the store payload minus `content` and `moduleId`, plus **`updatedAt`, which is required** (nullable).
- A stale token gets the flash error `CONFLICT_ERROR`, followed by a redirect back.
- When the dates are in the wrong order: flash `DATE_ORDER_ERROR`.
- On success, flash « Paramètres enregistrés. » and redirect per `redirectTo`. `content` is never changed.
- Send dates back as `YYYY-MM-DD`. The stored `availableUntil` is the inclusive end of the day, so re-sending the full ISO string from the props would shift it.

### `PUT /contents/:contentId` (JSON: `accept: application/json`)

- **200**
  - When `content` was sent: `{ item: { id, updatedAt }, html, removed: string[] }`. `html` is the stored HTML (save profile, after the image sync). `removed` merges the sanitizer and image reports without duplicates.
  - When `content` was not sent: `{ item }`, unchanged for builder callers.
- **409** `{ code: 'E_CONFLICT', message, item }`. For pages it also carries `html`, the save-profile HTML of the stored row, for « Charger la dernière version ».
- **422**
  - Pages: `{ code: 'empty', message: 'Saisissez le contenu de la page.' }`.
  - `{ errors: [{ field: 'availableUntil', … }] }` for the date order.
  - VineJS errors for `content` over 1 000 000 characters or `description` over 20 000.
- Non-JSON requests get a flash. Success with removals reads « Contenu mis à jour avec succès. {formatRemoved}. ».

### `/learn`

- Editors (`CoursePolicy.edit`) open `?content=` of a draft. Learners still get 404. `currentContent.isPublished` tells the UI it is a draft.
- `pageSource` (save-profile HTML: no `tabindex`, no `.ed-table`, no `loading`) and `imageMaxMb` are present only when the user can edit, edit mode is on (`isEditModeOn`) and the shown content is a page.
- `currentContent.content` stays the render-profile HTML for display.

## Deviations from Plan

1. **[Rule 2 - Security] The API `createContent` also syncs page images.** `POST modules/:id/contents` with `contentType: 'page'` runs `syncPageImages` in its transaction. Without it, that path would keep foreign-course image URLs and store pages with no pivot (T-06-32). For non-pages it only sanitizes, since `syncPageImages` refuses non-pages.
2. **[Rule 2 - Correctness] Empty after the image sync.** If `store` ends up with an empty body once refused images are stripped, it rolls the transaction back and returns the same `content` field error.
3. **Shared helpers moved.** `availability()` and `DATE_ORDER_ERROR` moved from `course_contents_controller.ts` into `course_structure_service.ts`, where they are reused by the settings PUT. `EMPTY_PAGE_ERROR` was added there too. `isEmptyRich` and `mergeRemoved` were added to `app/helpers/rich_html.ts`, which is not in `files_modified`.
4. **Settings success copy.** « Paramètres enregistrés. » is not specified by the plan or the UI-SPEC.
5. **Verification environment.** The plan's verify commands (main checkout, fnm Node 22, port 3609) were replaced by the orchestrator's worktree setup: default Node 24, `DB_FILENAME=./tmp/w609.sqlite3`, `PORT=3579`, `CONTENT_STORAGE_PATH=./tmp/storage-w609`. Both were removed afterwards.

## Verification

- `page_content_save.spec.ts`: 15/15. `builder_moves` + `authorization_contents`: 55/55.
- Full functional suite: 471/471. This covers `learn_sanitize`, `edit_mode` and `builder_bulk`.
- `bun run typecheck`, `bun run lint` and `bun run check:debt` pass.

## TDD Gate Compliance

Both tasks were `tdd="true"`, but there is no separate `test(...)` commit. Each spec was written after the implementation and landed in the task's `feat` commit. It passed on its first run, so RED was never observed. The assertions do cover behaviour that did not exist before: the learner/editor draft split, the 409 `html`, the `empty` 422 and the stored-content checks.

## Known Limits

- Conflict detection uses `sameSecond`, so two saves in the same second are not detected (T-06-34, documented).
- The store-path `PARENT_ERROR` flash for a foreign `moduleId` is not covered by a test.
- `ContentProgress` gets a row when an editor opens a draft on `/learn` (existing behaviour for any shown content).
- The `/learn` outline stays published-only. The UI's previous/next must handle a current content that is missing from the list (research Pitfall 1).

## Known Stubs

None. The description stays plain text until 06-14 (as planned).

## Threat Flags

None. The new routes and draft access are covered by T-06-31..T-06-37.

## Self-Check: PASSED

- FOUND: app/controllers/page_contents_controller.ts, app/validators/page_content.ts, tests/functional/page_content_save.spec.ts
- FOUND commits: 6f24f08, 8f5f958, 485ed21
- Acceptance greps:
  - `static async createContent`: 1
  - route grep: 4
  - `syncPageImages(` / `sanitizeRich(` in the page controller: 1 / 1
  - French messages: 3
  - forbidden calls: 0
  - `pageSource`: 1
  - `imageMaxMb`: 2
  - `maxLength(1_000_000)`: 3
  - `code: 'empty'`: 1
