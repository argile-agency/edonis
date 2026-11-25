---
phase: 06-page-content
plan: 17
subsystem: page-images
tags: [ssrf, image-import, editor, security]
requires: [06-05, 06-08, 06-13, 06-15]
provides:
  - safeFetchToFile / isBlockedAddress / guardedLookup (app/helpers/safe_fetch.ts)
  - POST /courses/:id/images/import (courses.images.import)
  - image dialog tabs « Téléverser » / « Depuis une adresse »
affects: [image-dialog, page_images_controller, docs/PAGE_CONTENT.md]
tech-stack:
  added: []
  patterns: [lookup-time SSRF guard with net.BlockList, module-level test override for outbound fetch]
key-files:
  created:
    - app/helpers/safe_fetch.ts
    - tests/functional/helpers/http_server.ts
    - tests/functional/safe_fetch.spec.ts
    - tests/functional/page_images_import.spec.ts
  modified:
    - app/controllers/page_images_controller.ts
    - app/validators/page_content.ts
    - start/routes.ts
    - inertia/components/editor/dialogs/image-dialog.tsx
    - inertia/lib/upload_image.ts
    - docs/PAGE_CONTENT.md
decisions:
  - "Port rule (80/443) made testable through an allowedPorts option; the route only gets it from the test-only safeFetchOverrides"
  - "Network failures (DNS, refused, TLS) and too many redirects map to 422 { code: 'http' } without status; the dialog then drops « (erreur …) »"
  - "Validator is string + maxLength 2000 without vine .url(): URL parsing, scheme and host checks live in safeFetchToFile so each failure keeps its own code"
metrics:
  duration: ~45 min
  completed: 2026-11-25
  tasks: 2
  files: 10
---

# Phase 06 Plan 17: Image import from an address Summary

SSRF-safe copy-from-URL for page images: `safeFetchToFile` on node:http(s) with a `net.BlockList` check on IP literals and inside `lookup` on every hop, bounded by 3 redirects, 10 s total and the effective image cap while streaming; the result goes through the 06-05 sharp pipeline, and the image dialog gains the « Depuis une adresse » tab.

## Tasks

| # | Task | Commit |
|---|------|--------|
| 1 | safeFetchToFile with lookup-time SSRF guard + local test server + spec (15 tests) | d175e8a |
| 2 | Import route, dialog tab, importImage client, docs, functional spec (4 tests) | c594351 |

## What was built

- `app/helpers/safe_fetch.ts`: block list from research Pattern 7 (v4 and v6, IPv4-mapped matched by BlockList); `guardedLookup(resolve?)` refuses if any resolved address is blocked (handles `all: true` and single-address calls); `safeFetchToFile(url, { maxBytes, timeoutMs, maxRedirects, lookup, resolve, allowedPorts })` returns `{ path, bytes }` in `tmp/page-images/*.download` or throws `SafeFetchError` (`E_INVALID | E_SSRF | E_TIMEOUT | E_TOO_LARGE | E_HTTP | E_REDIRECTS`, `.status`, `.bytes`). `agent: false`, `accept: image/*`, `user-agent: Edonis-LMS`, `AbortSignal.timeout` for the whole transfer, partial file removed on any error.
- `PageImagesController.import`: `CoursePolicy.edit`, validator, cap from `imageMaxMb(course)`, `storeForCourse`, audit `page_image.import` with `{ courseId, fileId, host }` only. 422 codes: `invalid`, `ssrf`, `timeout`, `too_large {size, cap}`, `http {status?}`, `not_image`, `svg`. Route shares `pageImagesThrottle` with upload.
- Dialog: controlled `Tabs` (`aria-label="Source de l'image"`), URL form (`noValidate`, submit stops propagation so it never reaches an enclosing page form through the portal), status « Import en cours… », S7 URL error copy. « Changer d'image » returns to the tabs.

## Verification

- typecheck, `bun run lint`, `check:debt`, `bun run build`: pass.
- `safe_fetch.spec.ts` 15/15 (literals incl. `[::ffff:127.0.0.1]`, `2130706433`, `0x7f.1`, NAT64; DNS answer containing a blocked address; redirect to 169.254.169.254; loop; declared and streamed oversize with partial-file cleanup; timeout; 404).
- `page_images_import.spec.ts` + `page_images.spec.ts` 17/17.
- `node ace test unit functional`: 664/664 (baseline 645 + 19 new).
- Browser `page_content` + `page_content_a11y`: 13/13.
- No package.json / lock change.

## Deviations from Plan

1. [Rule 3 - Blocking] Added `allowedPorts` option and a test-only `safeFetchOverrides` export: the 80/443 rule otherwise makes the ephemeral-port local server unreachable. Production callers never set either.
2. [Rule 2 - Correctness] No `.url()` in the VineJS validator (string, trim, 1..2000): vine's URL rule would turn some SSRF cases (e.g. `http://2130706433/`) into `invalid` and its 422 shape differs from the `{ code }` contract; validation failure is mapped to `{ code: 'invalid' }`.
3. [Rule 2] Unreachable hosts / too many redirects map to `http` without status, with a status-less error line in the dialog.
4. Import client lives in `inertia/lib/upload_image.ts` (`importImage`, next to `uploadImage`) rather than inline in the dialog; `UploadResult` failure codes extended.
5. Test commands ran on default Node 24 with a private DB/port per orchestrator instructions, not the plan's fnm Node 22 line.

## Post-deploy

Check outbound HTTP from the Infomaniak host with one import; if blocked, imports show « Impossible de récupérer l'image » and uploads are unaffected.

## Known Stubs

None.

## Self-Check: PASSED

- Files listed above exist; commits d175e8a and c594351 present in `git log`.
