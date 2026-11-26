---
phase: 06-page-content
plan: 18
subsystem: phase-gate
tags: [gate, walkthrough]
status: complete
completed: 2026-11-26
---

# Phase 6 Plan 18: Gate and owner walkthrough

## Task 1 — full gate (2026-11-26, Node 24, SQLite)
- lint, typecheck, check:debt, build: exit 0
- unit + functional: 664/664
- full seeded browser suite: 106/108. The 2 failures were timeouts under load (`accessibility.spec.ts` loginAs waitForURL 5 s; `course_page.spec.ts` « turning edit mode off with a pending save asks first » test timeout). Both files re-run alone: 18/18 green. Suspected cause: the suite took ~11 min with a dev server (`bin/server.js`, hot-hook, port 24678) running alongside.
- Shipped: all 18 plans; no D-25 drop item cut.
- Migrations since 5870972: 1793800000001 show_description, 0002 page_image_max_mb, 0003 course_image_uploads, 0004 MEDIUMTEXT on MySQL, 0005 courses.image_max_mb.
- package.json since 5870972: the 14 packages of 06-04 only (tiptap 3.35.0 set, highlight.js 11.12.0, lowlight 3.3.0, sharp 0.35.5).
- VALIDATION.md signed off (commit « docs(06): validation sign-off »).

## Task 2 — owner walkthrough
Steps presented to the owner on 2026-11-26. Owner answer (verbatim): « approuvé »

## Code review
06-REVIEW.md: 0 critical/high, 3 medium fixed (WR-01 locked conflict re-check, WR-02 description MEDIUMTEXT in 0004, WR-03 422 when image stripping empties the body), 5 low accepted. Unit + functional after fixes: 665/665.

## Post-deploy steps (demo.edonis.org, MariaDB)
- Build log shows `@img/sharp-linux-x64` installed by `npm i`.
- Migrations 1793800000001..0005 run; 0004 widens `content` and `description` to MEDIUMTEXT.
- Nightly `trash:purge` cron now also purges orphan images (48 h).
- Upload one image (sharp works) and import one by address (outbound HTTP works).

## Accepted limitations
- Conflict detection is to the second; legacy images may disappear (D-26); Word desktop lists paste as paragraphs; dark-mode hover contrast on orange deferred.
- Review IN-01..IN-05 left open for v0.1.

## Not verified
- No PostgreSQL/MySQL run (CI never ran: commits not pushed); `forUpdate` locks and migration 0004 untested on those engines.
- sharp and outbound HTTP on the Infomaniak pod.
