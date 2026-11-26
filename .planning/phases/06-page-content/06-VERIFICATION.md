---
phase: 06-page-content
verified: 2026-11-26T16:45:00Z
status: human_needed
score: 6/6 roadmap success criteria verified (PAGE-01..08 satisfied)
overrides_applied: 0
human_verification:
  - test: "Push main (154 commits ahead of origin) and let the CI matrix run unit+functional on PostgreSQL and MySQL"
    expected: "All green. The PG/MySQL-only paths of this phase are migration 1793800000004 (MEDIUMTEXT for content and description), lockedContent() forUpdate in the in-place save and the settings form (WR-01 fix), and the course forUpdate locks"
    why_human: "Local gates ran on SQLite only; gh is not authenticated here and the phase code has never reached CI"
  - test: "Post-deploy on demo.edonis.org (MariaDB): check the build log for @img/sharp-linux-x64, run the migrations, upload one image and import one by URL, confirm 0004 widened course_contents.content and description"
    expected: "Upload returns an optimised WebP, the import works through the proxy, SHOW COLUMNS shows MEDIUMTEXT for both columns"
    why_human: "Production host, native binary and MariaDB engine cannot be checked from this workspace; 06-18-PLAN lists these as post-deploy steps and 06-18-SUMMARY does not record them"
---

# Phase 6: Page Content Verification Report

**Phase Goal:** Teachers can create rich text pages with embedded media
**Verified:** 2026-11-26
**Status:** human_needed (code goal achieved; the PG/MySQL engine paths and the prod deploy are unverified)
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Teacher can create Page content with the WYSIWYG editor in the builder | VERIFIED | Routes `pages.create`/`pages.store` (start/routes.ts:432-433) → `PageContentsController.store` sanitizes, rejects empty bodies, attaches images in a transaction. Type chooser → form → /learn covered by browser test « chooser → Page → form → « Enregistrer et afficher » lands on /learn » (ran it: pass). Tiptap editor in `inertia/components/editor/rich-editor.tsx` + in-place save on /learn through `contents.update` |
| 2 | WYSIWYG supports headings, formatting, lists, links, tables | VERIFIED | toolbar.tsx: Style dropdown (Titre 2/3/4), Gras, Italique, Liste à puces, Liste numérotée, Lien (dialog), Insérer un tableau (`insertTable`). Extensions in `extensions/index.ts` (StarterKit, Heading, TableKit, Link with `isAllowedUri`). Browser test « toolbar heading, bold, list and table are saved » (ran: pass) |
| 3 | Teacher can embed images (upload or URL) and videos (YouTube/Vimeo) | VERIFIED | `POST /courses/:id/images` (sharp WebP pipeline, CoursePolicy.edit, throttle) and `POST /courses/:id/images/import` (safe_fetch SSRF guard); image dialog has upload and « Depuis une adresse » tabs. Video dialog uses `youtubeEmbedUrl`/Vimeo parsing in `inertia/lib/safe_url.ts`; sanitizer keeps only `youtube-nocookie.com/embed/{11}` and `player.vimeo.com/video/{n}` inside `div.ed-video`; CSP `frameSrc` allows exactly those two hosts. Functional specs page_images, page_images_import, page_image_attach, video_embed all green |
| 4 | Content is sanitized on save and render (no XSS) | VERIFIED | One allow-list `app/helpers/rich_html.ts` (`sanitizeRich`). Save callers: page_contents_controller.ts:70/80/161, course_contents_controller.ts:487/494/565/596. Render callers: course_contents_controller.ts:170/174 (learn), builder_props.ts:75. All 4 `dangerouslySetInnerHTML` sinks receive render-sanitized HTML. My own probe (bun) of 7 payloads (script, onerror, case/tab-obfuscated javascript:, `/\evil.com`, svg onload, foreign iframe, srcdoc on an allowed iframe, `</code><script>` in a code block, CSS url(), math/mglyph/style mXSS): every output safe |
| 5 | Student can view rendered Page content in course view | VERIFIED | `learn` action serializes the content and replaces `content`/`description` with render-profile HTML; learn.tsx:658 renders it in `.ed-content`. Browser test « a learner sees the rendered demo page » (ran: pass) |
| 6 | Source view edits HTML/code blocks; script, onerror and javascript: are stripped on save and never execute on render | VERIFIED | `source-mode.tsx` (textarea, parsed in inert `<template>`), toggled by toolbar « Source HTML ». Save half: functional test page_content_save.spec.ts asserts no `<script`, `onerror`, `javascript:` in the stored row and the removal flash. Render half: browser test « the seeded XSS page runs nothing, in light and dark mode » stores the payload raw (asserts `<script>` is in the row), then checks no dialog, `window.__xss` undefined, no script/onerror/javascript: in the DOM (ran: pass) |

**Score:** 6/6 truths verified

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `app/helpers/rich_html.ts` | VERIFIED | 298 lines, save/render profiles, removal report, wired to both controllers and builder props |
| `app/controllers/page_contents_controller.ts` | VERIFIED | create/store/settings/updateSettings; locked conflict check (WR-01) |
| `app/controllers/page_images_controller.ts`, `app/services/page_image_*.ts`, `app/helpers/safe_fetch.ts` | VERIFIED | Upload, import, access-checked serving, attach with IDOR check |
| `app/services/image_purge_service.ts` | VERIFIED | 48 h orphan purge; image_purge.spec.ts green |
| `inertia/components/editor/*` (rich-editor, toolbar, source-mode, dialogs, extensions) | VERIFIED | Substantive and exercised by the browser specs |
| `inertia/pages/courses/contents/page_form.tsx` | VERIFIED | 409 lines; page_form.spec.ts exists (not rerun by me) |
| Migrations 1793800000001..0005 | VERIFIED on SQLite | 0004 is MySQL-only and never ran anywhere (see human items) |

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| Page form / in-place editor | DB `course_contents.content` | `sanitizeRich(...,'save')` → `syncPageImages` → transaction | WIRED |
| DB content | learn.tsx `.ed-content` | `sanitizeRich(...,'render')` in `CourseContentsController.learn` | WIRED |
| Image dialog | `/courses/:id/images[/import]` | `inertia/lib/upload_image.ts` | WIRED |
| Stored `<img src="/courses/:id/images/:fileId">` | `PageImagesController.show` | course-scoped access check | WIRED |
| Video iframe | browser | CSP `frameSrc` youtube-nocookie + vimeo (config/shield.ts:18) | WIRED |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Unit + functional suite | `DB_FILENAME=./tmp/wver.sqlite3 PORT=3592 CONTENT_STORAGE_PATH=./tmp/storage-ver node ace test unit functional` | 665 passed (665), 25 s | PASS |
| Phase end-to-end browser spec | `node ace test browser --files tests/browser/page_content.spec.ts` (seeded private DB) | 8 passed (8) | PASS |
| Sanitizer against 7 hostile payloads | bun script calling `sanitizeRich` in save and render modes | all outputs free of script/handlers/javascript:/srcdoc/svg/math/style | PASS |

Not rerun by me: page_editor, page_form, page_content_a11y, builder, header browser specs (caller reported the full suite 106/108 with the 2 timeouts green on rerun).

### Probe Execution

No probes declared or present for this phase.

### Requirements Coverage

| Requirement | Status | Evidence |
|-------------|--------|----------|
| PAGE-01 create Page with WYSIWYG | SATISFIED | SC1 |
| PAGE-02 headings, bold, italic, lists, links | SATISFIED | SC2 |
| PAGE-03 image upload or URL | SATISFIED | SC3 |
| PAGE-04 YouTube/Vimeo | SATISFIED | SC3 |
| PAGE-05 tables | SATISFIED | SC2 |
| PAGE-06 sanitized on save and render | SATISFIED | SC4 |
| PAGE-07 student views rendered page | SATISFIED | SC5 |
| PAGE-08 source mode, allow-list on save and render, nothing executes | SATISFIED | SC6 |

No orphaned requirements. Bookkeeping: REQUIREMENTS.md still lists PAGE-01..08 as Pending and ROADMAP.md leaves Phase 6 and its 18 plans unchecked; the orchestrator should flip them.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (phase files since 5870972 in app, inertia, database, start, config) | - | TBD/FIXME/XXX/TODO/HACK | none found | - |
| `app/controllers/course_contents_controller.ts` | storeContent (~487) | builder JSON create with `contentType: 'page'` has no empty-body check | Info | Accepted in the 06-REVIEW resolution; pages are created through the form |
| `app/helpers/rich_html.ts` | 186 | `div.ed-video` with no kept media drops its text (IN-05) | Info | Accepted as known limit for v0.1 |
| `.planning/phases/06-page-content/06-18-SUMMARY.md` | frontmatter | `status: partial`; lacks the « Post-deploy steps », « Accepted limitations », « Not verified » sections required by 06-18-PLAN | Info | Documentation only; the post-deploy steps are carried as human items here |

Review findings IN-01..IN-05 remain open by owner decision. WR-01..03 fixes confirmed in code: `lockedContent` + recheck in the transaction (course_contents_controller.ts:573, page_contents_controller.ts:166), empty check after image sync (course_contents_controller.ts:586), migration 0004 widens `description` too.

### Human Verification Required

The owner walkthrough (06-18 Task 2: creation, in-place editing, images, videos, source mode XSS, learner view in light and dark mode) was approved on 2026-11-26, so visual items are covered. Remaining:

1. **CI matrix on PostgreSQL and MySQL.** Push main (154 commits ahead of origin) and let CI run. Expected: green. Why: all local gates ran on SQLite. The phase adds engine-specific code (migration 0004 MySQL branch, `forUpdate` row locks) that has never run.
2. **Post-deploy on demo.edonis.org (MariaDB).** Check that sharp installed its Linux binary, that migrations ran, and that 0004 widened both columns. Then upload one image and import one by URL. Why: this is a production host and a native binary.

### Gaps Summary

No code gaps. All six roadmap success criteria and PAGE-01..08 are backed by code that I traced and by tests that I ran myself: 665/665 unit+functional, and 8/8 in the phase's end-to-end browser spec, including the SC6 render-half XSS test against a raw-stored payload. My own sanitizer probe agrees. The status is human_needed only because the PG/MySQL engine paths and the MariaDB production deploy are unverified.

---

_Verified: 2026-11-26_
_Verifier: Claude (gsd-verifier)_
