---
phase: 06-page-content
plan: 14
subsystem: page-content
tags: [rich-description, sanitize-html, xss, builder, d-24]
requires:
  - 06-01 sanitizeRich description profile
  - 06-07 RichEditor variant="description"
  - 06-09 page form endpoints
  - 06-10 showDescription in the outline
  - 06-11 page_form.tsx
provides:
  - nullIfEmpty(html) in app/helpers/rich_html.ts (empty-after-cleaning description → null)
  - rich page descriptions in the page form, course outline, /learn header and builder details panel (read-only)
  - .ed-content-compact (inertia/css/app.css)
affects: [course outline, /learn header, builder details panel, page form]
tech-stack:
  added: []
  patterns: [save-profile on write, render-profile on read, read-only rich field in panel (D-24)]
key-files:
  created:
    - tests/functional/page_description.spec.ts
  modified:
    - app/helpers/rich_html.ts
    - app/controllers/page_contents_controller.ts
    - app/controllers/course_contents_controller.ts
    - app/helpers/builder_props.ts
    - app/validators/page_content.ts
    - inertia/pages/courses/contents/page_form.tsx
    - inertia/components/builder/builder-row.tsx
    - inertia/components/builder/details-panel.tsx
    - inertia/pages/courses/learn.tsx
    - inertia/css/app.css
    - docs/PAGE_CONTENT.md
    - tests/browser/builder.spec.ts
decisions:
  - A description is only rewritten when the request sends it: body saves on /learn and details-panel patches leave it as stored
  - Only page descriptions are rich; other content types keep plain-text descriptions (unchanged validators, React text render)
  - The details panel gets a settingsHref prop; when set (pages) it shows the description as compact HTML with « Modifier dans les paramètres » and has no textarea, so it can never send description
metrics:
  duration: ~40min
  completed: 2026-11-25
---

# Phase 06 Plan 14: Rich page description Summary

Page descriptions are now written in the description editor variant, stored through the `description` sanitize profile on all four write paths, and shown as render-profile HTML in `.ed-content-compact` in the course outline, the `/learn` header and (read-only) the builder details panel.

## Tasks

| Task | Commit | Result |
|------|--------|--------|
| T1 description profile on save and render | e62c78e, ebf8404, 434eb1f | `sanitizeRich(…, 'description', 'save')` + `nullIfEmpty` in `PageContentsController.store/updateSettings`, and by `createContent`/`updateContent` when the type is `page`. `loadBuilderStructure` and `learn()` map page descriptions through `sanitizeRich(…, 'description', 'render')`. New `page_description.spec.ts` (3 tests). |
| T2 editor, compact render, read-only panel, docs | 2ea50ea | `page_form.tsx` second lazy `RichEditor` (`variant="description"`, `id="page-description"`, dirty tracked); `builder-row.tsx` and `learn.tsx` render page descriptions as HTML with `ed-content ed-content-compact`; `details-panel.tsx` read-only for pages with the settings link; `.ed-content-compact` CSS; docs paragraph « Page descriptions ». |

## Contracts

- Write paths: when `description` is sent for a page it is stored as `nullIfEmpty(sanitizeRich(d, 'description', 'save').html)`; when it is not sent (in-place body save, panel `isPublished`/date patch, settings without the field) the stored value is untouched (tested).
- `DetailsPanel` new optional prop `settingsHref`; `builder-row.tsx` passes `/courses/:id/contents/:contentId/settings` for pages.
- `page_form.tsx` sends `description` from the editor's `getHTML()` (falls back to the stored description if the lazy editor has not mounted yet, so a quick submit never wipes it).
- The 06-11 aria shortcut on `#page-content` now loops over `content` and `description` (same shortcut, both surfaces get `aria-invalid`/`-error` in `aria-describedby`). `rich-editor.tsx` not touched.

## Deviations from Plan

1. **[Rule 3 - Blocking] `tests/browser/builder.spec.ts` updated.** The BUILD-08 test typed a description into a *page* row's panel textarea, which D-24 removes. It now uses a section row's panel (sections keep the textarea), and a new test checks the page panel is read-only (no textarea, rich HTML shown, link to settings). Commit 2ea50ea.
2. **[Rule 1 - Bug] Description wiped by saves that do not send it.** The first T1 version always merged `description` for pages, so a body-only or panel-only PUT could set it to `undefined`. Fixed in ebf8404 (only when sent) with tests for a body save, an `isPublished` patch and a settings save without the field. 434eb1f keeps the `/learn` render call on one line.
3. **`app/validators/page_content.ts`** comment updated (it said « plain text until 06-14 »). No rule change.
4. **Test fix during T1:** the description profile stores `<strong>`, not `<b>` (b is unwrapped by the 06-01 contract), so the JSON test uses `<strong onclick>`.

## TDD Gate Compliance

T1 was `tdd="true"`, but the tests landed in the same `feat` commit as the code (no separate RED commit). The new tests check behaviour that did not exist before (description stored with `<script>`/`<img>`/`<table>` before this change).

## Verification

- `bun run typecheck`, `bun run lint`, `bun run check:debt`, `bun run build`: exit 0.
- Functional: page_description, page_content_save, courses_show, learn_sanitize: 31/31.
- Browser: builder, page_form, page_content, page_content_a11y, page_editor, course_page: 46/46 (builder.spec gained 1 test; full browser total now 108, only touched specs run).
- Full unit + functional (fresh migrate-only DB): 637/637 (634 + 3 new).
- Greps: `'description', 'save'` page_contents_controller 2, course_contents_controller 2; `'description', 'render'` builder_props 1 + course_contents_controller 1; `variant="description"` in page_form.tsx: 1; « Modifier dans les paramètres » in details-panel.tsx: 1; `ed-content-compact` in builder-row.tsx + learn.tsx: 2.

## Known limits

- Legacy plain-text descriptions lose their line breaks when shown as HTML or loaded in the editor (accepted, research Q1).
- `inertia/` has pre-existing `tsc -p inertia/tsconfig.json` errors in unrelated files (learn.tsx unused imports etc.); none in the lines changed here. Not in scope.

## Threat Flags

None beyond the plan's register: T-06-52 (both sinks render server render-profile HTML, four write paths save-profile; tested), T-06-53 (panel read-only for pages), T-06-54 (existing 20 000-char limit).

## Self-Check: PASSED
