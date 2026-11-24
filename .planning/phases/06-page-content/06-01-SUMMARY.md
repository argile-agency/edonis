---
phase: 06-page-content
plan: 01
subsystem: page-content / security
tags: [sanitize-html, xss, allow-list, learn]
requires: []
provides:
  - app/helpers/rich_html.ts (sanitizeRich, formatRemoved, VIDEO_SRC, PAGE_IMAGE_SRC, renderPasses)
  - tests/fixtures/rich_html_contract.html (S8 contract fixture)
affects:
  - /learn page render (course_contents_controller#learn)
tech-stack:
  added: []
  patterns: [one allow-list two profiles, inventory-diff removal report, render-only string post-pass]
key-files:
  created:
    - app/helpers/rich_html.ts
    - tests/fixtures/rich_html_contract.html
    - tests/unit/rich_html.spec.ts
  modified:
    - app/controllers/course_contents_controller.ts
    - tests/functional/learn_sanitize.spec.ts
  deleted:
    - app/helpers/sanitize_html.ts
decisions:
  - Unwrapped span/mark/div and the ed-video box are not counted in the report (no content lost); img and iframe count as « image non autorisée » / « vidéo non autorisée (host) » instead of « balise img/iframe »
  - iframe kept only as direct child of div.ed-video, tracked with an onOpenTag/onCloseTag stack (sanitize-html frames have no parent)
  - a[href] kept only for http(s), mailto or a single leading `/` after stripping control chars (blocks `/\host`, ` //host`, `/\t/host`)
metrics:
  duration: ~45min
  completed: 2026-11-24
---

# Phase 06 Plan 01: One HTML allow-list (save + render) Summary

`sanitizeRich(html, 'page'|'description', 'save'|'render')` in `app/helpers/rich_html.ts` implements the UI-SPEC S8 stored-HTML contract with sanitize-html (no `defaults` spread), returns a French removal report by inventory diff, and `/learn` now renders page HTML through its render profile; `sanitize_html.ts` is gone.

## Exported API (for downstream plans)

- `type RichProfile = 'page' | 'description'`, `type RichMode = 'save' | 'render'`
- `PALETTE_KEYS`, `CALLOUTS` (kind → French label), `CODE_LANGUAGES` (16 ids)
- `PAGE_IMAGE_SRC = /^\/courses\/(\d+)\/images\/(\d+)$/` (groups: courseId, fileId; 06-06/06-09 check ownership)
- `VIDEO_SRC` (youtube-nocookie embed or Vimeo `?h=` regex)
- `sanitizeRich(html, profile, mode): { html: string; removed: string[] }` — `removed` holds distinct labels in first-occurrence order
- `formatRemoved(labels): string` — « 7 éléments retirés : a, b, c, d, e et 2 autre(s) » / « 1 élément retiré : a »
- `renderPasses: Array<(html: string) => string>` — empty; 06-16 pushes the code-highlight pass

Render mode adds `loading="lazy"` on img/iframe, `referrerpolicy` + `allow` on iframe, `&amp;dnt=1` / `?dnt=1` on Vimeo src, `tabindex="0"` on pre, and the `.ed-table` wrapper. Save mode never emits them.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1 RED | da53132 | fixture + 11 unit cases |
| 1 GREEN | ba7d06e | rich_html.ts |
| 2 | 827cea0 | /learn wired, sanitize_html.ts deleted, functional spec updated (4 cases) |

## Verification

- `node ace test unit --files=tests/unit/rich_html.spec.ts`: 11 passed
- `node ace test functional --files=tests/functional/learn_sanitize.spec.ts` (private SQLite, port 3601): 4 passed
- `bun run typecheck`, `bun run lint`, `bun run check:debt`: clean

## Deviations from Plan

- **[Rule 3 - Blocking] Node version for functional tests:** the shared `node_modules/better-sqlite3` is built for Node 24 (ABI 137), so the plan's Node 22 PATH fails the migration step. Functional tests ran with fnm Node v24.20.0; unit tests ran on Node 22.
- **Test expectation change (planned in Pitfall 10, broader than stated):** the old "inline formatting is kept" case now expects `<h2 style="text-align:center">A</h2><p>B</p><a href="https://x.org">C</a>` (colour, font-size, `target`, `rel` dropped per S8).
- Worktree setup only (not committed): `node_modules` symlinked from the main checkout and `.env` copied, both git-ignored.

## TDD Gate Compliance

`test(...)` commit da53132 precedes `feat(...)` commit ba7d06e. The RED run was not observed failing: the implementation was drafted while the first (hung, Vite port 24678 clash) test run was pending, so the first completed run was already green.

## Known Stubs

- `renderPasses` is intentionally empty; 06-16 adds code highlighting.

## Self-Check: PASSED

- FOUND: app/helpers/rich_html.ts, tests/fixtures/rich_html_contract.html, tests/unit/rich_html.spec.ts
- MISSING (intended): app/helpers/sanitize_html.ts
- FOUND commits: da53132, ba7d06e, 827cea0
