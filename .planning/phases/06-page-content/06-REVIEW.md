---
phase: 06-page-content
reviewed: 2026-11-26T00:00:00Z
depth: standard
files_reviewed: 24
files_reviewed_list:
  - app/helpers/rich_html.ts
  - app/helpers/code_highlight.ts
  - app/helpers/safe_fetch.ts
  - app/helpers/image_cap.ts
  - app/helpers/builder_props.ts
  - app/controllers/page_contents_controller.ts
  - app/controllers/page_images_controller.ts
  - app/controllers/course_contents_controller.ts
  - app/controllers/edit_mode_controller.ts
  - app/controllers/files_controller.ts
  - app/controllers/courses_controller.ts
  - app/services/content_file_access_service.ts
  - app/services/course_structure_service.ts
  - app/services/file_storage_service.ts
  - app/services/image_purge_service.ts
  - app/services/page_image_attach_service.ts
  - app/services/page_image_service.ts
  - app/services/trash_purge_service.ts
  - app/validators/page_content.ts
  - app/validators/course_content.ts
  - app/validators/course.ts
  - database/migrations/1793800000001..1793800000005
  - inertia/pages/courses/learn.tsx (save/conflict/render paths)
  - inertia/lib/upload_image.ts, inertia/lib/safe_url.ts, inertia/lib/unsaved_guard.ts, inertia/components/editor/source-mode.tsx
findings:
  critical: 0
  warning: 3
  info: 5
  total: 8
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-11-26
**Depth:** standard
**Files Reviewed:** 24 (see list; range `a6d46ac^..HEAD`)
**Status:** issues_found

## Summary

Severity mapping to the frontmatter: critical -> critical, high/medium -> warning, low -> info.

**XSS:** none found. `sanitizeRich` was probed with these inputs: control-char `javascript:`, `/\host` and ` //host` hrefs, stray `</p>` to unbalance the iframe parent stack, an iframe outside `div.ed-video`, `onerror` on `img`, unknown classes mixed with palette classes, and `</code><script>` inside a highlighted code block. All of them came out safe. The render post-pass (`renderOnly`) and `highlightCodeBlocks` are string replacements on sanitize-html output, where `<`, `>` and `"` are always escaped, so they cannot inject markup. Every `dangerouslySetInnerHTML` sink (learn.tsx:485/658, builder-row.tsx:62, details-panel.tsx:114) receives server-sanitized render-profile HTML. The 409 body still carries raw `item.content`, but no client reads it.

**SSRF:** no exploitable gap. Every hop is checked: scheme, credentials, ports 80/443, IP literals, DNS answers through the guarded `lookup` (no TOCTOU), a total timeout and a byte cap. IPv4-mapped IPv6 hits the v4 rules, which was verified with node 24 BlockList. The remaining gaps (`::/96` IPv4-compatible, Teredo `2001::/32`) are hardening only, with no known exploit from a Linux host, so they are not listed as findings.

**Image access control:** `canViewCourseImage` is scoped to the course in the URL. Staged images are visible to course staff only. Saves strip foreign course ids and ids that are not staged (`syncPageImages`). No IDOR found.

**Main concerns:** the 409 conflict check is not atomic. On MariaDB (prod), a sanitized description can overflow TEXT. The empty-page check is skipped once images are stripped on update.

## Warnings

### WR-01 (medium): conflict check runs outside the transaction without a row lock, so saves can be lost and concurrent saves can fail with a 500

**File:** `app/controllers/course_contents_controller.ts:528` (check) vs `:556-584` (write); same pattern in `app/controllers/page_contents_controller.ts:144-163` (`updateSettings`)
**Issue:** `sameSecond(content.updatedAt, expected)` compares against the row loaded at request start. The write happens later in a separate transaction and nothing locks the row.
**Failure scenarios:**
1. Two teachers open the page with token U. Both press « Enregistrer » at about the same time. Both requests read U, both pass the check, and the second write silently overwrites the first. This is the lost update that D-05's conflict check exists to prevent.
2. Both saves add the same newly uploaded image. Each `syncPageImages` reads the old pivot set and inserts `(content_id, file_id)`. The second insert violates the `content_content_files` composite PK, the request fails with a 500, and the editor shows a generic error.
**Fix:** re-read and lock the row inside the transaction, then run the check there:
```ts
const removed = await db.transaction(async (trx) => {
  const locked = await CourseContent.query({ client: trx })
    .where('id', content.id).forUpdate().firstOrFail()
  if (expected !== undefined && !sameSecond(locked.updatedAt, expected)) throw new Conflict(locked)
  ...
})
```
Map `Conflict` to the existing 409/flash response. Apply the same pattern to `PageContentsController.updateSettings`. SQLite serialises writers, so only PG and MySQL/MariaDB are affected.

### WR-02 (medium): on MySQL/MariaDB, a sanitized page description can exceed the TEXT column, causing a 500 or silent truncation

**File:** `app/validators/page_content.ts:6`, `app/validators/course_content.ts:52,78` (`maxLength(20000)`), column `course_contents.description` = `text` (migration 1763370568724:26); migration `1793800000004` widens only `content`.
**Issue:** the 20,000 limit applies to the raw input, before sanitizing. Sanitizing escapes text: each `&` becomes `&amp;` (5x), and the `<`/`>` in typed text become `&lt;`/`&gt;` (4x). Multibyte UTF-8 adds more bytes on top.
**Failure scenario:** on prod (MariaDB), a teacher pastes a ~15,000-character description full of `&` or `<` (for example a code sample or a URL list). It sanitizes to more than 65,535 bytes. In strict mode the INSERT/UPDATE fails with « Data too long », a 500 on the page form. In non-strict mode the description is truncated mid-tag and the remainder is lost. PG and SQLite are not affected.
**Fix:** in 1793800000004 (or a new 0006, since 0004 may already have run on prod), also `MODIFY description MEDIUMTEXT NULL` on MySQL. Alternatively, reject in the controller when `Buffer.byteLength(sanitized) > 65535`.

### WR-03 (medium): in-place save can store an empty page once unauthorized images are stripped; the builder JSON create has no emptiness check

**File:** `app/controllers/course_contents_controller.ts:550` (check before sync) and `:560-566` (sync result saved unchecked); `:485-500` (`storeContent`, no check at all)
**Issue:** `PageContentsController.store` re-checks `isEmptyRich(synced.html)` after `syncPageImages` (page_contents_controller.ts:92). `updateContent` checks only the pre-sync HTML.
**Failure scenario:** a teacher's page body consists of one image whose staging row has since been purged (for example the editor was open for more than 48 h), or of one image pasted from another course. On save, `syncPageImages` strips the image. The page is stored empty (`''`) with a 200 response, learners see « Cette page est vide », and the editor replaces its content with the empty HTML. The UI-SPEC S3 rule « empty page refused » is bypassed. `POST /modules/:moduleId/contents` with `contentType: 'page'` also creates empty pages.
**Fix:** after the sync, `if (isEmptyRich(html)) throw new EmptyPage()` (roll back), and map it to the existing 422 `{ code: 'empty' }` / flash. Apply the same check in `storeContent` when `contentType === 'page'`.

## Info

### IN-01 (low): a course cap above a lowered platform cap blocks every save of the course settings form

**File:** `app/validators/course.ts:66-72` with `inertia/pages/courses/edit.tsx:87,99,341-349`
**Issue:** the form always sends `imageMaxMb`. If an admin lowers the platform cap from 10 to 5 Mo, a course stored at 10 fails `belowPlatformCap`. The browser's `max={platformImageMaxMb}` also blocks submit.
**Failure scenario:** a teacher edits only the course title, the save is refused with « La limite ne peut pas dépasser 5 Mo » on a field they did not touch. `image_cap.ts:9` says lowering the platform cap "never needs a rewrite", but the form forces one.
**Fix:** let the validator accept the stored value unchanged, or clamp it on load (`Math.min(course.imageMaxMb, platformMax)`) / on save instead of rejecting.

### IN-02 (low): the nightly purge can race a concurrent attach on PostgreSQL (theoretical, purge window only)

**File:** `app/services/image_purge_service.ts:79-84,114`
**Issue:** the repeated `NOT EXISTS(pivot)` on the DELETE uses the statement snapshot. If a save transaction inserts the pivot for a file staged more than 48 h ago and commits while the purge DELETE waits on the FK key-share lock, PG's re-check does not re-run the subquery. The row is deleted, `ON DELETE CASCADE` removes the fresh pivot, and the blob is unlinked. The saved page then shows a broken image.
**Fix:** `SELECT … FOR UPDATE` on the candidate `content_files` rows before re-checking. Alternatively, in `syncPageImages`, lock (`forUpdate`) the `content_files` rows being attached so the two transactions serialise.

### IN-03 (low): page-image blobs of a hard-deleted course are never purged

**File:** `app/services/image_purge_service.ts:46-51`, migration `1793800000003` (`course_id … onDelete CASCADE`), `courses_controller.ts:259`
**Issue:** `course.delete()` cascades the contents, then the pivots, then `course_image_uploads`. The `content_files` rows are left with no pivot and no staging row. The purge requires `whereExists(staged)` and TrashPurgeService only sees trashed roots, so neither ever deletes them.
**Failure scenario:** each deleted course leaves its optimised images on disk and in `content_files` forever. These are learner-facing teaching images, so this is a storage leak, not a data exposure: they are admin-only via `/files/:id/download`. Phase-4 attachments already behave this way, but phase 6 makes it routine.
**Fix:** before `course.delete()`, collect the course's file ids and run the same orphan delete + `removeBlobs` as `TrashPurgeService.forceDelete`. Alternatively, let the purge also take files with no pivot and no staging row that are referenced nowhere.

### IN-04 (low): SHA-256 dedup turns image upload into a cross-course existence oracle

**File:** `app/services/page_image_service.ts:99-115`, `app/services/file_storage_service.ts` (`storeSource` dedup)
**Issue:** the upload response returns `fileId`. On a dedup hit it is an existing id from any course.
**Failure scenario:** a teacher of course B uploads a candidate image. The re-encoded WebP is deterministic for identical inputs and sharp settings. A low `fileId` that is not new tells them the image already exists elsewhere on the platform, and the id can be compared against ids seen in other courses. No bytes leak, since `canViewCourseImage` stays course-scoped.
**Fix:** acceptable for v0.1 if documented. Otherwise return an opaque per-course reference instead of the global id.

### IN-05 (low): a `div.ed-video` without a kept media child drops its whole subtree, text included

**File:** `app/helpers/rich_html.ts:186`
**Issue:** `return frame.mediaChildren.length === 0` returns `true` (remove with content), not `'excludeTag'`.
**Failure scenario:** pasted or legacy HTML such as `<div class="ed-video"><p>Voir la vidéo : …</p><iframe src="https://evil…"></iframe></div>`. The iframe is refused, so the div has no media, and the paragraph text disappears too. The report says only « vidéo non autorisée », not that text was lost. Verified: `<div class="ed-video"><p></p></p></div>…` sanitizes to `''`.
**Fix:** `return frame.mediaChildren.length === 0 ? 'excludeTag' : false`, which unwraps the box and keeps its text.

## Not reviewed

These were not reviewed beyond grep: `inertia/components/editor/toolbar.tsx`, `dialogs/image-dialog.tsx`, `dialogs/link-dialog.tsx`, `dialogs/video-dialog.tsx`, `rich-editor.tsx`, `extensions/*`, most of `inertia/pages/courses/contents/page_form.tsx`, `type-chooser.tsx`, `details-panel.tsx` (beyond the HTML sink), `inertia/pages/admin/settings.tsx`, and `inertia/css/app.css`. The server sanitizes on both save and render, so client-side defects there cannot produce stored XSS.

`course_bulk_actions_controller.ts` (unchanged) copies page pivots only within the same course, which stays consistent with `syncPageImages`.

---

_Reviewed: 2026-11-26_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Resolution (2026-11-26)

- WR-01 fixed: `lockedContent` re-reads the row inside the save transaction (`forUpdate` on PG/MySQL) for the in-place save and the settings form.
- WR-02 fixed: migration 0004 (not yet run on any MySQL) now widens `description` too.
- WR-03 fixed: in-place save returns 422 `empty` when image stripping empties the body; test added. Builder create path left as is (page bodies are created through the page form).
- IN-01..IN-05: accepted as known limits for v0.1, not fixed.
