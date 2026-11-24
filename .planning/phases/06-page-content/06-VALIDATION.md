---
phase: 6
slug: page-content
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-11-24
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Test map source: `06-RESEARCH.md` § Validation Architecture.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Japa 4 (`@japa/runner`, api-client, browser-client on Playwright, `@axe-core/playwright`) |
| **Config file** | `adonisrc.ts` (suites), `tests/bootstrap.ts` |
| **Quick run command** | `node ace test unit` / `node ace test functional --files=tests/functional/<file>.spec.ts` |
| **Full suite command** | `node ace test unit functional` then `NODE_ENV=test node ace migration:run --force && node ace db:seed && node ace test browser` |
| **Estimated runtime** | ~90 s unit+functional, ~4 min browser |

---

## Sampling Rate

- **After every task commit:** the task's own spec file (`--files=`) + `bun run typecheck`
- **After every plan wave:** `bun run lint && bun run typecheck && bun run check:debt && node ace test unit functional`
- **Before `/gsd:verify-work`:** full suite incl. seeded browser suite green; one manual MariaDB run of the MEDIUMTEXT migration
- **Max feedback latency:** 120 seconds

---

## Per-Task Verification Map

Per task (planner, 2026-11-24). Plans 06-14..06-17 are the D-25 drop items, in drop order 4, 3, 2, 1; mark their rows « cut (D-25) » if dropped.

| Task ID | Wave | Requirement | Threats | Test Type | Automated Command | File Exists | Status |
|---|---|---|---|---|---|---|---|
| 06-01-T1 | 1 | PAGE-06/08 | T1,T2,T3 | unit | `node ace test unit --files=tests/unit/rich_html.spec.ts` | ❌ W0 (created by task) | ⬜ pending |
| 06-01-T2 | 1 | PAGE-06/07 | T1 | functional | `node ace test functional --files=tests/functional/learn_sanitize.spec.ts` | ✅ update | ⬜ pending |
| 06-02-T1 | 1 | PAGE-01/03 (D-06, D-16, Pitfall 5) | T10 | functional | `node ace test functional --files=tests/functional/page_schema.spec.ts` | ❌ created by task | ⬜ pending |
| 06-02-T2 | 1 | D-14/D-23 | T7 | unit + functional | `node ace test unit --files=tests/unit/app_setting_validator.spec.ts && node ace test functional --files=tests/functional/app_settings.spec.ts` | ✅ extend | ⬜ pending |
| 06-03-T1 | 1 | PAGE-04 | T3,T9 | unit + functional | `node ace test unit --files=tests/unit/safe_url.spec.ts && node ace test functional --files=tests/functional/video_embed.spec.ts` | ✅ / ❌ created | ⬜ pending |
| 06-03-T2 | 1 | PAGE-07 | — | build + grep | `bun run build && grep .ed-callout-tip inertia/css/app.css` | n/a | ⬜ pending |
| 06-04-T1 | 1 | PAGE-01/03 | T-06-SC | human (blocking) | `owner answer in 06-04-SUMMARY.md` | n/a | ⬜ pending |
| 06-04-T2 | 1 | PAGE-01/03 | T-06-SC | lockfile + smoke | `grep @img/sharp-linux-x64 package-lock.json && sharp webp smoke` | n/a | ⬜ pending |
| 06-05-T1 | 2 | PAGE-03 | T7,T8,T9 | functional | `node ace test functional --files=tests/functional/files_download.spec.ts` | ✅ regression | ⬜ pending |
| 06-05-T2 | 2 | PAGE-03 | T5,T7,T8,T12 | functional | `node ace test functional --files=tests/functional/page_images.spec.ts` | ❌ created by task | ⬜ pending |
| 06-06-T1 | 2 | PAGE-03/06 | T4 | functional | `node ace test functional --files=tests/functional/page_image_attach.spec.ts` | ❌ created by task | ⬜ pending |
| 06-06-T2 | 2 | PAGE-03 (D-16) | T13 | functional | `node ace test functional --files=tests/functional/image_purge.spec.ts` | ❌ created by task | ⬜ pending |
| 06-07-T1..T3 | 2 | PAGE-01/02/05/08 | T1,T2 | lint + build | `bun run lint && bun run build (behaviour in 06-12/06-13 browser)` | n/a | ⬜ pending |
| 06-08-T1 | 3 | D-05 | T11 | unit | `node ace test unit --files=tests/unit/unsaved_guard.spec.ts` | ❌ created by task | ⬜ pending |
| 06-08-T2..T3 | 3 | PAGE-02/03/04 | T1,T3,T12 | typecheck + build | `bun run typecheck && bun run build (behaviour in 06-13 browser)` | n/a | ⬜ pending |
| 06-09-T1 | 3 | PAGE-01/06/08 | T1,T4,T10 | functional | `node ace test functional --files=tests/functional/page_content_save.spec.ts` | ❌ created by task | ⬜ pending |
| 06-09-T2 | 3 | PAGE-06/07/08 (SC6 save, Pitfall 1) | T1,T10,T11 | functional | `same file + learn_sanitize, edit_mode, builder_bulk` | ❌ / ✅ | ⬜ pending |
| 06-10-T1 | 4 | PAGE-01 (D-06) | — | unit + functional | `node ace test unit --files=tests/unit/builder_tree.spec.ts && node ace test functional --files=tests/functional/courses_show.spec.ts` | ✅ extend | ⬜ pending |
| 06-10-T2 | 4 | PAGE-01 (D-01, D-03) | — | build | `bun run build` | n/a | ⬜ pending |
| 06-10-T3 | 4 | PAGE-01 (S11) | — | browser | `node ace test browser --files=tests/browser/builder.spec.ts` | ✅ update | ⬜ pending |
| 06-11-T1..T2 | 4 | PAGE-01 (D-02) | T11 | browser | `node ace test browser --files=tests/browser/page_form.spec.ts` | ❌ created by task | ⬜ pending |
| 06-12-T1 | 4 | EDITPAGE-03 amended | — | functional | `node ace test functional --files=tests/functional/edit_mode.spec.ts` | ✅ extend | ⬜ pending |
| 06-12-T2..T3 | 4 | PAGE-01/07/08 (D-04, D-05, D-18) | T1,T11 | browser | `node ace test browser --files=tests/browser/page_editor.spec.ts --files=tests/browser/header.spec.ts` | ❌ / ✅ extend | ⬜ pending |
| 06-13-T1 | 5 | D-22, D-26 | — | seed x2 + grep | `node ace db:seed (twice) && grep trash:purge docs/PAGE_CONTENT.md` | n/a | ⬜ pending |
| 06-13-T2 | 5 | PAGE-01..08 (SC6 render, round trip, a11y) | T1,T2 | browser | `node ace test browser --files=tests/browser/page_content.spec.ts --files=tests/browser/page_content_a11y.spec.ts` | ❌ created by task | ⬜ pending |
| 06-14-T1..T2 | 6 | PAGE-06 (rich description, drop 4) | T1 | functional | `node ace test functional --files=tests/functional/page_description.spec.ts` | ❌ created by task | ⬜ pending |
| 06-15-T1..T2 | 7 | D-14 course cap (drop 3) | T7 | functional | `node ace test functional --files=tests/functional/course_image_cap.spec.ts` | ❌ created by task | ⬜ pending |
| 06-16-T1..T2 | 8 | D-19 colouring (drop 2) | T1 | unit | `node ace test unit --files=tests/unit/code_highlight.spec.ts` | ❌ created by task | ⬜ pending |
| 06-17-T1 | 9 | PAGE-03 copy-from-URL (drop 1) | T6,T7 | functional | `node ace test functional --files=tests/functional/safe_fetch.spec.ts` | ❌ created by task | ⬜ pending |
| 06-17-T2 | 9 | PAGE-03 copy-from-URL (drop 1) | T6,T8 | functional | `node ace test functional --files=tests/functional/page_images_import.spec.ts` | ❌ created by task | ⬜ pending |
| 06-18-T1 | 10 | all | — | full gate | `lint, typecheck, check:debt, build, unit+functional, seeded browser suite` | n/a | ⬜ pending |
| 06-18-T2 | 10 | all | — | human (blocking) | `owner walkthrough answer in 06-18-SUMMARY.md` | n/a | ⬜ pending |

Requirement → test map:

| Requirement | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|-----------------|-----------|-------------------|-------------|--------|
| PAGE-06/08 | Allow-list contract fixture unchanged; script, onerror, javascript:, //host, foreign iframe, style color, unknown class removed; report labels exact | unit | `node ace test unit --files=tests/unit/rich_html.spec.ts` | ❌ W0 | ⬜ pending |
| PAGE-06/08 (SC6 save) | Save with `<script>`, `<img onerror>`, `javascript:` → 200, stored clean, `removed` lists 3 labels | functional | `node ace test functional --files=tests/functional/page_content_save.spec.ts` | ❌ W0 | ⬜ pending |
| PAGE-06 | Description profile on every write path | functional | same | ❌ W0 | ⬜ pending |
| PAGE-07 | `/learn` render profile, render attrs, server-side highlight, `.ed-table` | functional | `node ace test functional --files=tests/functional/learn_sanitize.spec.ts` | ✅ update | ⬜ pending |
| PAGE-07 | Draft page: editor 200, learner 404 | functional | `page_content_save.spec.ts` | ❌ W0 | ⬜ pending |
| PAGE-08 (SC6 render) | Seeded XSS page: no dialog, no `window.__xss`, light + dark | browser | `node ace test browser --files=tests/browser/page_content.spec.ts` | ❌ W0 | ⬜ pending |
| PAGE-01 | Chooser → Page → form → « Enregistrer et afficher » lands on `/learn` | browser | same | ❌ W0 | ⬜ pending |
| PAGE-01 / D-04 / EDITPAGE-03 amended | Edit mode with page shown stays on `/learn`; save; leave guard; 409 conflict | browser | `page_content.spec.ts`, `header.spec.ts` | ❌ / ✅ extend | ⬜ pending |
| PAGE-02/05 | Toolbar emits h2–h4, marks, lists, link, table; round trip removes nothing | browser | `page_content.spec.ts` | ❌ W0 | ⬜ pending |
| PAGE-03 | Upload → WebP ≤ 2000 px, no EXIF, dedup; SVG/oversize/non-image rejected; staff preview; learner 403 unattached; IDOR id stripped | functional | `node ace test functional --files=tests/functional/page_images.spec.ts` | ❌ W0 | ⬜ pending |
| PAGE-03 (copy-from-URL) | Private/loopback/encoded IPs and redirect to metadata blocked; size cap mid-stream; timeout; non-image | functional | `node ace test functional --files=tests/functional/safe_fetch.spec.ts` | ❌ W0 | ⬜ pending |
| PAGE-03 / D-16 | Orphan purge 48 h rules, dry run | functional | `node ace test functional --files=tests/functional/image_purge.spec.ts` | ❌ W0 | ⬜ pending |
| D-14 / D-23 | Effective cap = min(course, platform); range 1–20 | functional + unit | `app_settings.spec.ts` (extend) | ✅ extend | ⬜ pending |
| PAGE-04 | Vimeo/YouTube URL parsing; foreign host → null | unit | `node ace test unit --files=tests/unit/safe_url.spec.ts` | ✅ extend | ⬜ pending |
| PAGE-04 | CSP has both frame hosts; « Vidéo » Vimeo → iframe, other → link card | functional + browser | `learn_sanitize.spec.ts` / `page_content.spec.ts` | ✅ / ❌ | ⬜ pending |
| a11y | axe critical/serious on the 5 UI-SPEC targets | browser | `node ace test browser --files=tests/browser/page_content_a11y.spec.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `tests/unit/rich_html.spec.ts` — allow-list contract fixture + removal report
- [ ] `tests/functional/page_content_save.spec.ts` — SC6 save, description profile, draft access
- [ ] `tests/functional/page_images.spec.ts` + image fixtures (JPG with GPS EXIF, PNG, GIF, SVG, oversize, non-image)
- [ ] `tests/functional/safe_fetch.spec.ts` — local HTTP server + injectable lookup
- [ ] `tests/functional/image_purge.spec.ts`
- [ ] `tests/browser/page_content.spec.ts`, `tests/browser/page_content_a11y.spec.ts` + seeded XSS page fixture

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| MEDIUMTEXT migration on MariaDB | PAGE-01 | CI SQLite does not show the 64 KB TEXT limit | `docker compose up mysql`, run migrations up/down, save a > 64 KB page |
| sharp install on Infomaniak | PAGE-03 | Production pod glibc unknown | After deploy: upload a JPG, check WebP served; check build log lists `@img/sharp-linux-x64` |
| Paste from Word desktop | D-21 | Needs desktop Word | Paste a doc with headings, lists, table; note the documented list limit |
| Owner walkthrough | all | Product acceptance | Chooser → page form → in-place edit → images, video, code → learner view, light + dark |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
