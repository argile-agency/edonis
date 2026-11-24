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

Filled by the planner per task (`<automated>` blocks). Requirement → test map:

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
