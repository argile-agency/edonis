---
phase: 06-page-content
plan: 13
subsystem: page-content
tags: [seeder, docs, e2e, xss, axe, round-trip]
requires:
  - 06-01 sanitizeRich + rich_html_contract.html
  - 06-05 PageImageService.storeForCourse
  - 06-06 syncPageImages
  - 06-10 type chooser, 06-11 page form, 06-12 in-place editor
provides:
  - "Seeded demo page « Bienvenue dans le cours » with every S8 element and an attached platform image"
  - "Seeded raw legacy page « Test de sécurité » (non-production only) for the SC6 render test"
  - "docs/PAGE_CONTENT.md (D-22, D-26) and a README Key Features entry"
  - "tests/browser/page_content.spec.ts (8 tests), tests/browser/page_content_a11y.spec.ts (5 tests, 6 axe checks)"
  - "analyze(page, tags?, exclude?) in tests/browser/helpers/axe.ts"
affects: [06-14..06-17 add their own paragraph to docs/PAGE_CONTENT.md]
tech-stack:
  added: []
  patterns: [idempotent seeder via updateOrCreate by title, seeded image stored like a teacher upload then attached in a transaction]
key-files:
  created:
    - docs/PAGE_CONTENT.md
    - tests/browser/page_content.spec.ts
    - tests/browser/page_content_a11y.spec.ts
  modified:
    - database/seeders/course_content_seeder.ts
    - README.md
    - inertia/pages/courses/learn.tsx
    - tests/browser/helpers/axe.ts
    - .planning/todos/completed/2026-11-17-rethink-html-handling-in-course-activities.md (moved)
    - .planning/todos/completed/2026-11-03-video-embeds-blocked-by-csp.md (moved)
key-decisions:
  - "The whole course_content_seeder is now idempotent: modules are matched by (courseId, title), contents by (moduleId, title). Before this change, running db:seed twice duplicated every module and content."
  - "The raw XSS page is seeded only when not in production, so the public demo does not show it"
  - "The demo HTML goes through sanitizeRich(…, 'save'), and the seed throws if anything is removed, so the seeded page cannot drift from the contract"
  - "axe excludes `.ed-video iframe`: the YouTube player document is third-party markup"
metrics:
  duration: ~1h15
  completed: 2026-11-25
  tasks: 2
  files: 9
requirements: [PAGE-01, PAGE-02, PAGE-03, PAGE-04, PAGE-05, PAGE-06, PAGE-07, PAGE-08]
---

# Phase 6 Plan 13: Demo data, media documentation and end-to-end proofs Summary

The seeded demo course has a welcome page that uses every element of the stored-HTML contract, including a real platform image (sharp PNG, then WebP, staged and attached). A raw legacy page holds script, onerror and javascript: payloads. `docs/PAGE_CONTENT.md` and the README describe the media handling. Two browser specs prove success criteria 1–6 and the 5 UI-SPEC axe targets on that seeded data.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| T1 seeder, docs, todos | 8e5fb52 | `course_content_seeder.ts` idempotent; « Bienvenue dans le cours » demo page with image attached through `syncPageImages`; « Test de sécurité » raw; `docs/PAGE_CONTENT.md`; README entry, and « page editor » removed from the README's "Planned work" line; both folded todos `git mv`'d to `completed/` |
| Rule 1 fix | 7e0de18 | `/learn` outline: the current item was unreadable (muted text on the orange `bg-accent`, light text on it in dark mode) |
| T2 browser specs | bdf478a | `page_content.spec.ts` 8 tests, `page_content_a11y.spec.ts` 5 tests / 6 axe checks, optional `exclude` on `analyze()` |

## Verification

- Seeding twice on a fresh SQLite DB exits 0. Counts stay at 6 modules and 12 contents. One image is stored, staged and attached (`image-1.webp`).
- `page_content.spec.ts` and `page_content_a11y.spec.ts` pass 13/13. The full browser suite passes 107/107 (94 before this plan, plus 13).
- typecheck, lint and prettier exit 0. `bun run build` exits 0.
- Acceptance greps:
  - docs: `48 h` 2, `WebP` 2, `Word` 2, `/uploads/` 1, `trash:purge` 3.
  - README: `PAGE_CONTENT.md` 1.
  - spec: 8 tests, with `__xss`, `rich_html_contract.html` and `docs-internal-guid` present.
  - a11y spec: 6 `assertNoSeriousViolations` calls, filtered on critical and serious.
- Run on Node 24 with `tmp/w613.sqlite3`, port 3585 and `CONTENT_STORAGE_PATH=./tmp/storage-w613`, which is also passed to the seed so that the image blob lands in the test store. All of them were deleted afterwards.

## What the specs prove

- **SC6 render.** A student opens « Test de sécurité » in light mode, then again in dark mode, with `html.dark` asserted. No dialog fires, `window.__xss` stays undefined, and the content has no script, `[onerror]` or `javascript:` link. The test first asserts that the stored row still contains `<script>`, so it cannot pass vacuously.
- **Round trip.** Admin, on the seeded demo page. The fixture is loaded with its image src swapped for the seeded image URL, then goes source → visual → source → save. Checks: the PUT returns 200 with `removed: []`, no « Contenu nettoyé » alert appears, and the stored HTML keeps the image, the callouts and Vimeo. The row's `content` and `updated_at` are restored in `finally`.
- **Learner view.** `h2`/`h3`, `.ed-table table`, 4 `role="note"`, the palette and highlight classes, `pre[tabindex="0"]` and a `youtube-nocookie` iframe are all present. The lazy image is scrolled into view, then the test waits for `naturalWidth > 0`.
- **Toolbar.** Style → Titre 2, Gras, Liste à puces and Tableau → Insérer un tableau are each used, and the stored HTML contains `<h2>`, `<strong>`, `<ul>` and `<table>`.
- **Paste.** Google-Docs-like HTML gives `h2` and `ul > li`, with no `h1`, `style=`, `font-family` or `docs-internal-guid`.
- **Vidéo.** A non-YouTube/Vimeo URL shows « Cette vidéo s'ouvre sur un autre site. », no iframe, and a link to the URL.
- **Draft.** The 06-12 follow-up. A draft shows « Brouillon » and no Précédent/Suivant, while a published neighbour keeps Suivant.
- **SC1 path.** Chooser → Page → Ajouter → form → « Enregistrer et afficher » lands on `/learn?content={new id}` with the body rendered.
- **axe (critical/serious = 0):**
  - chooser open;
  - page form with Disponibilité and Achèvement open and the title error shown;
  - in-place editor with a table and a callout, toolbar focused by Alt+F10;
  - image dialog showing « Format non accepté » (a `.bmp` file);
  - learner demo page in light, then in dark.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The current outline item on /learn failed contrast**
- **Found during:** Task 2, axe target 5, now that the seeded demo page has an `estimatedTime`.
- **Issue:** On the active row, which has the orange `bg-accent`, two things failed contrast:
  - the muted « 10min » text, in light mode;
  - the light foreground, in dark mode.
- **Fix:** On the current item, the time inherits the row colour. In dark mode the row text is the dark `--background`, applied with `[.dark_&]:text-[hsl(var(--background))]`. The project's `dark:` variant is media-based and `text-background` is not generated, so the class-based arbitrary variant is used; it also follows the theme toggle.
- **Not fixed:** `hover:bg-accent` with light text in dark mode, on the other rows and across the app, has the same contrast problem. That is a theme-level issue outside this plan. axe does not check hover.
- **Files:** inertia/pages/courses/learn.tsx
- **Commit:** 7e0de18

**2. [Rule 3] axe scanned the YouTube player document**
- **Issue:** axe enters iframes and reported 3 violations inside YouTube's player markup, which we cannot change.
- **Fix:** `analyze()` takes an optional `exclude` list. The page-content a11y spec excludes `.ed-video iframe`, and other callers are unchanged.
- **Commit:** bdf478a

**3. [Rule 2 - Correctness] Idempotent seeder**
- **Issue:** The plan asked for idempotency on the new pages. The existing seeder used `create` everywhere, so a second `db:seed` duplicated all modules and contents.
- **Fix:** All rows now go through `updateOrCreate`. A side effect: re-seeding resets the seeded demo rows to their seeded values.

**4. XSS page not seeded in production.** The plan seeds it unconditionally. It is gated on `!app.inProduction` so demo.edonis.org does not show a « Test de sécurité » page. The test, dev and CI environments still get it.

**5. Test adjustments (not product changes)**
- **Toolbar clicks.** The editor takes focus back asynchronously after a toolbar click, and Playwright typed the first character before it did. The `tool()` helper waits for `#page-body:focus`.
- **Paste.** The test selects all before pasting. ProseMirror merges the first pasted block into a non-empty paragraph, which is the standard behaviour.

**6. Environment.** The plan's Node 22 and port 3623 were replaced by the orchestrator's Node 24, `tmp/w613.sqlite3` and port 3585.

## Known Stubs

None.

## Threat Flags

None. T-06-49 is mitigated by the seeded raw page and the render test in both themes. T-06-50 is mitigated by the round-trip test.

## Self-Check: PASSED

- FOUND: docs/PAGE_CONTENT.md, tests/browser/page_content.spec.ts, tests/browser/page_content_a11y.spec.ts, .planning/todos/completed/ (both todos), and `pending/` no longer holds either.
- FOUND commits: 8e5fb52, 7e0de18, bdf478a
