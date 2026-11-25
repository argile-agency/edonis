---
phase: 06-page-content
plan: 12
subsystem: page-content
tags: [learn, in-place-editor, edit-mode, conflict, cleaning-report, drafts]
requires:
  - 06-03 .ed-content render on /learn
  - 06-07 RichEditor + EditorSkeleton
  - 06-08 dialogs, useUnsavedGuard
  - 06-09 PUT /contents/:contentId JSON { item, html, removed }, 409 html, 422 empty, pageSource/imageMaxMb on /learn
provides:
  - "POST /edit-mode accepts optional contentId (int >= 1); from learn with a page of the course, on and off both redirect to /courses/:id/learn?content={id}"
  - "EditModeSwitch sends currentContent.id from courses/learn"
  - "S4 in-place page editor on /learn: #page-save-status, Annuler les modifications, Paramètres, Enregistrer, Ctrl/Cmd+S, cleaning report, conflict Alert"
  - "Brouillon badge on /learn; previous/next hidden when the shown content is not in the published outline"
  - "REQUIREMENTS.md EDITPAGE-01 and EDITPAGE-03 Phase 6 amendments"
affects: [06-13 browser tests, 06-11 page form (Paramètres link target), 06-14]
tech-stack:
  added: []
  patterns: [lazy editor chunk only in the editing branch, stable save shortcut via ref, editor state re-seeded from props after preserveState toggles]
key-files:
  created:
    - tests/browser/page_editor.spec.ts
  modified:
    - app/validators/edit_mode.ts
    - app/controllers/edit_mode_controller.ts
    - inertia/components/layout/edit-mode-switch.tsx
    - inertia/pages/courses/learn.tsx
    - tests/functional/edit_mode.spec.ts
    - tests/browser/header.spec.ts
    - .planning/REQUIREMENTS.md
key-decisions:
  - "contentId validated with min(1), not positive(): Vine's positive() accepts 0"
  - "Typing during an in-flight save is kept: setHTML/markSaved are skipped when the editor changed since the request, the token is still adopted, the editor stays dirty"
  - "After a save with no removals the editor content is not replaced (keeps cursor and undo); with removals it shows the cleaned HTML"
  - "A draft not in the published outline hides Précédent, Suivant and Terminer le cours"
metrics:
  duration: ~45 min
  completed: 2026-11-25
  tasks: 3
  files: 8
---

# Phase 6 Plan 12: In-place page editor on /learn Summary

Teachers can now edit a page body on `/learn`, where learners read it. Turning on « Mode d'édition » while a page is shown keeps the same URL and swaps the body for the lazy `RichEditor`. Saving is explicit, through « Enregistrer » or Ctrl/Cmd+S, and goes to `PUT /contents/:id`. The page reports what the server cleaned, handles version conflicts, and asks before discarding or leaving with unsaved edits.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| T1 EDITPAGE-03 amendment | b28962b | validator `contentId`; controller looks up a page of this course (Lucid `whereHas('module')`, soft-delete scoped); switch sends `currentContent.id`; 5 functional tests; REQUIREMENTS.md amendments (2) |
| T2 S4 editor host | bf2e46e | `learn.tsx`: header actions, status table, cleaning Alert, conflict Alert, discard AlertDialog, `useUnsavedGuard(editing && dirty)`, Brouillon badge, previous/next guard |
| T3 browser tests | bd946ef | `page_editor.spec.ts` (6 tests), new header test for staying on `/learn` |

## Verification

- `edit_mode.spec.ts`: 24/24. Together with `learn_sanitize` and `page_content_save`: 43/43.
- Browser: `page_editor.spec.ts` 6/6, `header.spec.ts` + `course_page.spec.ts` 15/15.
- typecheck, lint, check:debt and build exit 0. All plan acceptance greps pass.
- Run on Node 24 with a private SQLite file and port 3582, as the orchestrator set up.

## Behaviour notes

- **Conflict granularity.** The `updatedAt` token is compared to the second (`sameSecond`). Two saves from different tabs within the same second are not detected. The browser test moves `updated_at` by an hour to stay clear of this limit.
- **Status texts** follow the S4 table. « Enregistrer » is disabled when the editor is clean, while saving, and during a conflict. « Annuler les modifications » is disabled when clean and while saving.
- **Focus after a discard** goes to the editor through `onCloseAutoFocus`, because the trigger button is disabled by then.
- **Edit-mode toggles use `preserveState`.** Because of this, the token, the last saved HTML, the status and the notices are re-seeded from props whenever `editing`, the content id, `updatedAt` or `pageSource` changes.
- **Discarding during a conflict keeps the conflict Alert.** S4 says it cannot be dismissed, so only « Charger la dernière version » clears it (fbc1ad1, review fix).
- **« Paramètres »** links to `/courses/:id/contents/:contentId/settings`. That page component comes from 06-11, built in a parallel worktree, so no test clicks it here.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `contentId: 0` was accepted**
- **Found during:** Task 1 (functional test).
- **Issue:** Vine's `positive()` only rejects values below 0.
- **Fix:** use `vine.number().min(1).withoutDecimals().optional()`.
- **Commit:** b28962b

**2. [Test adjustment] Invalid contentId is not a 422 on this route**
- **Found during:** Task 1.
- **Issue:** A non-JSON form-style request turns a validation error into a redirect back. The existing invalid-bodies test already allows for this.
- **Fix:** the test asserts the outcome instead: the request is not 2xx, the redirect has no `content=`, and the session has no `editMode` flag.

**3. [Rule 2 - Data loss] Typing during an in-flight save**
- **Issue:** Calling `setHTML`/`markSaved` after the response would have dropped text typed while the request was pending, or marked it as saved.
- **Fix:** both calls are skipped when the editor HTML changed since the request was sent.

**4. Environment.** The orchestrator's Node 24 / `tmp/w612.sqlite3` / port 3582 setup was used instead of the plan's Node 22 / 3612 / 3622. The DB files were deleted afterwards.

## TDD Gate Compliance

T1 was `tdd="true"`. The tests and the implementation landed in the same `feat` commit, with no separate `test(...)` commit. The spec was written after the controller change, so RED was only observed for `contentId: 0`, which failed before the `min(1)` fix.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: tests/browser/page_editor.spec.ts, inertia/pages/courses/learn.tsx, app/controllers/edit_mode_controller.ts
- FOUND commits: b28962b, bf2e46e, bd946ef
