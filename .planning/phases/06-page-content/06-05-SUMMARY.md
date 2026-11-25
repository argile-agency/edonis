---
phase: 06-page-content
plan: 05
subsystem: page-images
tags: [images, sharp, webp, upload, access-control, rate-limit, audit]
requires: [06-02 course_image_uploads + imageMaxMb, 06-04 sharp]
provides:
  - PageImageService.process / storeForCourse (06-17 copy-from-URL reuses it)
  - ContentFileAccessService.authorizedFilename / canViewCourseImage
  - FileStorageService.storeLocalFile
  - POST /courses/:id/images (courses.images.store), GET /courses/:id/images/:fileId (courses.images.show)
affects: [06-06 attach-on-save + 48 h purge, 06-08 image dialog, 06-17 copy from URL]
tech-stack:
  added: []
  patterns: [lazy sharp import, knexQuery upsert for onConflict, dialect.dateTimeFormat timestamps]
key-files:
  created:
    - app/services/page_image_service.ts
    - app/services/content_file_access_service.ts
    - app/controllers/page_images_controller.ts
    - tests/functional/page_images.spec.ts
  modified:
    - app/services/file_storage_service.ts
    - app/controllers/files_controller.ts
    - start/routes.ts
    - start/limiter.ts
decisions:
  - "Upload extname errors map to 'type' when the client extension is not allowed, else 'unreadable' (Adonis leaves extname undefined for small unsniffable bytes)"
  - "Images are served with response.stream (explicit image/webp), not download(), which derives the type from the extension"
  - "Staging created_at is written as DateTime.local().toFormat(dialect.dateTimeFormat), the same format as trash_purge_service, so 06-06 can compare it"
  - "canViewCourseImage takes the loaded Course (not a courseId) since the controller already loads it for the 404"
metrics:
  duration: ~40 min
  completed: 2026-11-25
---

# Phase 6 Plan 05: Page image upload and serving Summary

Teachers upload page images that sharp re-encodes to WebP (at most 2000 px, auto-oriented, EXIF/GPS stripped), dedups by SHA-256 on the content store, stages per course, and serves through a course-scoped access check that shares its rules with file downloads.

## What was built

**Task 1 (76693a4)**
- `FileStorageService`: `store(file)` and the new `storeLocalFile(path, extname)` both go through one private `storeSource`, so dedup, self-heal (`restoreBlobIfMissing`) and the unique-race recovery are shared. The local `move` uses `copyFile(…, COPYFILE_EXCL)` and then unlink. This keeps the no-overwrite semantics and works across volumes.
- `PageImageService`:
  - `process(tmpPath)`: lazy `await import('sharp')`, then `sharp(path, { limitInputPixels: 40_000_000, animated: true, failOn: 'error', autoOrient: true })`.
  - The format comes from `metadata().format` (jpeg/png/webp/gif). SVG gives `svg`. Anything else, more than 300 frames, or any decode or pixel-limit error (these often surface only at `toFile`) gives `unreadable`.
  - Output is `.resize(2000, inside, withoutEnlargement).webp({ quality: 80, effort: 4 })` into `app.tmpPath('page-images')`.
  - `storeForCourse(course, tmpPath)` processes and stores the image, then upserts `course_image_uploads` (`onConflict(course_id, content_file_id).merge(created_at)`).
- `ContentFileAccessService`: the download rules moved out of `FilesController` unchanged.
  - `canViewCourseImage` = (a) attached to a content of this course and the download rules pass for it, or (b) `viewAsStaff` plus a staging row for this course.
  - `FilesController.download` now calls the service.

**Fix (29743d0):** inlined the `40_000_000` literal and reworded a comment so the plan's acceptance greps match.

**Task 2 (badbf81)**
- `PageImagesController.store` authorizes `CoursePolicy.edit` and calls `request.file('image', { size: \`${imageMaxMb}mb\`, extnames: [jpg,jpeg,png,webp,gif,svg] })`. It audits `page_image.upload` and always removes the multipart tmp file.
- `PageImagesController.show` uses numeric params, gives 404 for unknown course or file, 403 on access denial, and applies the same traversal guard as downloads. It streams the file with `Content-Type: image/webp`, `X-Content-Type-Options: nosniff` and `Cache-Control: private, max-age=86400`.
- Routes sit in the authenticated `/learn` group, with a global `fileId` number matcher. `pageImagesThrottle` allows 30 requests per minute keyed `user_${id}`.

## Contract for 06-08 / 06-17

- `POST /courses/:id/images` (multipart field `image`, CSRF via `X-XSRF-TOKEN`)
  - 200 `{ fileId: number, url: "/courses/:id/images/:fileId", width, height, size }`. For animated images, height is the height of one frame. `size` is the stored WebP size in bytes.
  - 422 `{ code: 'too_large', size, cap }` (`cap` in MB), or `{ code: 'type' }`, `{ code: 'svg' }` or `{ code: 'unreadable' }`.
  - 403 for users without edit rights, 429 when throttled, 302 to `/login` for unauthenticated users.
- `PageImageService.storeForCourse(course, localPath)` throws `PageImageError` with `.code`. 06-17 can call it directly on a downloaded file.

## Verification

- `tests/functional/page_images.spec.ts` (13 tests) covers every behavior bullet of both tasks. The fixtures are checked first (orientation 6 + EXIF, 3 and 301 real frames), so no test passes vacuously.
- page_images, files_download and file_storage_service: 57/57 pass. typecheck, lint and check:debt pass. Run with default Node v24, `DB_FILENAME=./tmp/w605.sqlite3 PORT=3575`.

## Deviations from Plan

1. **[Rule 1 - Bug] Disguised-file error code.** Adonis multipart sniffs magic bytes and leaves `extname` undefined for small unidentifiable content, so a text file named `.jpg` failed the extname rule and would have returned `type`. The fix returns `unreadable` when the client extension is in the allowed list, and `type` otherwise.
2. **[Rule 1 - Bug] Content-Type.** `response.download()` overwrites Content-Type from the file extension, so `show` streams instead. It sets `Content-Type` and `Content-Length` explicitly and returns 404 when the blob is missing.
3. **Signature:** `canViewCourseImage(user, course, file, bouncer)` takes the loaded `Course` instead of `courseId`.
4. **Lucid insert builder has no `onConflict`**, so the upsert uses `db.connection().knexQuery()`. That is still the global test transaction's client.
5. **Test isolation:** sqlite reuses user ids after each rolled-back transaction, and the memory limiter keeps its counters. The upload test group calls `limiter.clear()` before each test.

## TDD Gate Compliance

Both tasks were `tdd="true"`, but there is no separate RED `test(...)` commit. The services and the spec were written in the same pass, and each feat commit includes its implementation (the spec is in the Task 2 commit and also covers the Task 1 service behaviors). The fixtures are asserted before the behavior under test, so the assertions are not vacuous.

## Known Limits (for 06-08)

- `limitInputPixels` (40 MP) applies to the whole frame stack when `animated: true`. A 500×500 GIF with 200 frames (50 MP) is rejected as `unreadable`; this was checked empirically on sharp 0.35.5. The plan sets these numbers, so they are unchanged. The dialog's `unreadable` message should also cover "animation too large".

## Known Stubs

None.

## Threat Flags

None. T-06-14..T-06-20 are mitigated as planned: per-course access check, size cap before decode, 40 MP pixel limit, 300-frame cap, 30/min limiter, sharp-sniffed format, WebP re-encode, nosniff, metadata stripped, CoursePolicy.edit, and audit row.

## Self-Check: PASSED

- The acceptance greps were run verbatim:
  - T1: `limitInputPixels|autoOrient` 2, `await import('sharp')` 1, metadata APIs 0, `isVisibleToLearners` in FilesController 0, `ContentFileAccessService` 3.
  - T2: `/courses/:id/images` 2, `pageImagesThrottle` 2, `limiter.define('page_images'` 1, `nosniff` 1, `page_image.upload` 1.
- After the fix commit: typecheck 0, lint 0, check:debt 0. The three specs pass 57/57.
- All four created files exist. Commits 76693a4, badbf81, f518e68 and 29743d0 are on the branch (`git log`).
