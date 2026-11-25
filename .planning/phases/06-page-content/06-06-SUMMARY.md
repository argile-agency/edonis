---
phase: 06-page-content
plan: 06
subsystem: page-images
tags: [images, idor, purge, trash, d-16]
requires:
  - 06-01 (PAGE_IMAGE_SRC in app/helpers/rich_html.ts)
  - 06-02 (course_image_uploads staging table)
provides:
  - "syncPageImages(trx, content, courseId, html, now?) → { html, removed }"
  - "ImagePurgeService.purgeOrphans({ now?, dryRun?, storage? }) → { fileIds, housekept }"
  - "IMAGE_STAGING_HOURS = 48, stagingCutoff(client, now)"
  - "TrashPurgeService.forceDelete(trx, courseId, roots, now?) skips recently staged files"
affects:
  - 06-09 (save paths call syncPageImages)
  - commands/trash_purge.ts (nightly cron, unchanged cron line)
tech-stack:
  added: []
  patterns:
    - "sanitize-html pass with allowedTags:false + exclusiveFilter to drop img without touching other markup"
    - "delete conditions repeated on the DELETE, survivors re-selected before unlinking blobs"
key-files:
  created:
    - app/services/page_image_attach_service.ts
    - app/services/image_purge_service.ts
    - tests/functional/page_image_attach.spec.ts
    - tests/functional/image_purge.spec.ts
  modified:
    - app/services/trash_purge_service.ts
    - commands/trash_purge.ts
decisions:
  - "syncPageImages takes courseId explicitly (5-arg form from the task action, not the 3-arg must_haves form); 06-09 must pass the course id"
  - "Ownership check for 'attached in this course' goes through ContentFile.whereHas('contents.module') so check:debt stays green; trashed contents (hidden by model hooks) do not count"
  - "Detached ids are re-staged with delete + insert (portable) instead of an engine-specific upsert"
  - "Staging created_at is written as now.toFormat(dialect.dateTimeFormat) so the SQLite string cutoff compare works"
metrics:
  duration: ~35 min
  completed: 2026-11-25
  tasks: 2
  files: 6
---

# Phase 06 Plan 06: Page image attach and 48 h purge Summary

Page saves now keep only `<img>` that point at the page's own course and at a file staged for or attached in that course (IDOR closed, « image non autorisée » reported), the page's file pivot mirrors its HTML with detached images re-staged, and the nightly `trash:purge` deletes images left unattached for 48 h without ever touching a recently staged blob.

## Tasks

| Task | Commits | Result |
|------|---------|--------|
| T1 syncPageImages | f8d3538 (test), f4f30a5 (feat) | 7 tests: same-course staged kept + pivot `image-{id}.webp`/`image/webp`; foreign URL course stripped; id staged only in course B stripped; sibling-page attachment kept; detach removes pivot and re-stages at `now`; other markup byte-identical after the pass; non-page refused |
| T2 purge + race fix | ee9948c (test), 12df747 (feat) | 7 tests: 49 h deleted with blob; 47 h kept; attached kept + housekeeping; attach/housekeep/detach/purge lifecycle; multi-course recent staging keeps; dry run deletes nothing; forceDelete keeps a file staged < 48 h |

Verification: typecheck, `bun run lint`, `check:debt` green; `page_image_attach`, `image_purge`, `trash_purge` (24 tests) and `trash.spec.ts` (30 tests) green on SQLite. `node ace trash:purge --dry-run` prints the new image line.

## Interface notes for 06-09 and 06-05

- Call `syncPageImages(trx, content, course.id, sanitizedHtml)` inside the save transaction, after `sanitizeRich(html, 'page', 'save')`; merge its `removed` into the report.
- Assumption on 06-05 (not visible here): its staging upsert must write `created_at` in the dialect format (`now.toFormat(client.dialect.dateTimeFormat)`), not a JS `Date`. On SQLite knex stores a `Date` as epoch ms, which would break the string cutoff compare and the purge would treat those rows as either always recent or always old. Check this at merge.

## Deviations from Plan

None in behaviour. Minor:
- `forceDelete` gained an optional 4th `now` parameter (threaded from `purgeCourse`) so the race test is deterministic; existing callers unchanged.
- `stagingCutoff()` exported from `image_purge_service.ts` beside `IMAGE_STAGING_HOURS` and reused in `forceDelete`.
- The plan's verify commands (main-checkout path, Node 22, port 3606) were replaced by the orchestrator's worktree setup (Node 24, `tmp/w606.sqlite3`, port 3576).

## Known limits

- `syncPageImages` passes the page's image ids in one `whereIn` (no chunking): fine for any realistic page, would need chunking past ~900 images on SQLite.
- The CLI purge is logged per run only (T-06-23 accepted).

## Self-Check: PASSED

- Files exist: app/services/page_image_attach_service.ts, app/services/image_purge_service.ts, tests/functional/page_image_attach.spec.ts, tests/functional/image_purge.spec.ts
- Commits exist: f8d3538, f4f30a5, ee9948c, 12df747
