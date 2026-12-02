---
gsd_state_version: 1.0
milestone: v0.1
milestone_name: milestone
status: "Phase 3.2 executing: plans 01-09 done, checkpoint 3b approved, step 4 run now, next plan 10"
stopped_at: Phase 3.2 plan 09 complete (batch 3b, evaluations and grades), checkpoint 3b approved, D-05 step 4 run now, next plan 10 (batch 4a)
last_updated: "2026-12-02T20:00:00.000Z"
last_activity: 2026-12-02
progress:
  total_phases: 22
  completed_phases: 9
  total_plans: 85
  completed_plans: 84
  percent: 41
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-03)

**Core value:** Easy course creation with demonstrable AI governance (renamed 2026-10-31; Moodle import moved to v2)
**Current focus:** Phase 3.2 — refonte visuelle (executing, next plan 10 = batch 4a, admin pages; D-05 step 4 run now)

## Milestones (realigned 2026-10-31, see `RECONCILIATION-2026-10-31.md`)

| Milestone | Date | Phases | State |
|---|---|---|---|
| v0.1 MVP | 2026-12-20 | 1 ✓, 2 ✓, 4 ✓, 5 (10 plans), 6, then 3 (6 plans) | 3/6 phases done; 26-39 🟡 H days / ≈ 5-6.5 🟡 A days left (RECONCILIATION §9); option (iii) chosen on the H figure, to be reconsidered against A; fallback: Phase 3 then bulk plans drop first |
| v1.0 Governance baseline + first pilots | 2027-03-31 | option (a): 17, 15, 16, 13, 14, then 7, 8, 10, 12, 9 | ~30 🟡 H / ≈ 10-13.5 🟡 A days vs ~7 available; budget raise to size on A (+3.5-6.5 A) |
| v1.1 | autumn 2027 | requirements only | — |
| v2 | undated | 11 Moodle import (parked), v2 requirements | not committed |

## Current Position

Phase: 3.2 (refonte visuelle) — executing, plans 01-07 done (checkpoint 1a approved, row 4 refused → --destructive-fill; checkpoint 1b approved, all 11 rows; checkpoint 2a approved, all 14 rows; checkpoint 2b approved, all 20 rows + current-item highlight amendment; plan 07 = batch 3a part 1, dashboard; plan 08 = batch 3a part 2, outline and builder; checkpoint 3a approved « approuvé », all 15 rows; plan 09 = batch 3b, evaluations and grades; checkpoint 3b approved « approved », all 12 rows; D-05 step 4: run now), next plan 10 (batch 4a)
Plan: —
Status: Phase 3.2 executing (9/13 plans)
Last activity: 2026-12-02

Next recommended run: `/gsd-execute-phase 3.2` (resumes at plan 10 = batch 4a, admin pages). Plan 09 (68fd9a2, 1d2d255, c0da817, 269e6cd): /evaluations figures on S-4 tones, « À corriger » soft-warning; grades on four token tiers (S-5); gradebook status icons on tokens, soft status badges, rows `hover:bg-muted`; pre-existing `aria-progressbar-name` (serious) fixed on /grades; new dark axe test for /evaluations and `a11y_refonte_3b.spec.ts`. Gates: unit+functional 732/732, browser 141/141. D-05 step 4: run now — owner replied « approved » to the recommendation « maintenant »; the owner may still switch to v1.0 before plan 10's checkpoint (plans 10-12 read the exact line in 03.2-09-SUMMARY.md). Open: « Instructeur: » empty on /grades pages, demo « Noté » submission has no grade (pre-existing). Plan 08 (e73e266, cdb4aa4, bfaf05d, 3ab997f, 86cd163): outline gets a server-side `canEdit` prop (`CoursePolicy.edit`, new functional test), muted hover rows, S-6 icons, soft « Requis », Badge icon slot, 20 px h2, EmptyState with « Ajouter du contenu » for editors only; builder delete confirmations on `buttonVariants({ variant: 'destructive' })` (labels unchanged), drag handle and move targets `hover:bg-muted`; new `a11y_refonte_3a.spec.ts`. Gates: unit+functional 732/732, browser 136/136. Not done: « Supprimer l'élément » (D-11), controller split. Open: the header highlights « Tableau de bord » on /courses/:id/outline and /evaluations (pre-existing). Plan 07 (7e52faa, fee9bdb, 1aa3a1a): ActionCard `tone` API (literal map, Card interactive, icon aria-hidden); `inertia/lib/roles.ts` (S-3 roleLabel/roleBadgeVariant); dashboard « Tableau de bord », S-9 h1, French role badges, no raw colour or dark: left; D-11 edit navigation.spec.ts:53; new dark axe test for the dashboard. Gates: unit+functional 729/729, browser 132/132. Deferred: dashboard avatar band stays above main (page-header spacing variant). Owner preference: no coral (`bg-accent`) as a current/selected highlight; use a teal tint + left bar as in outline-nav.tsx. Destructive fills stay on `--destructive-fill` (owner refusal at 1a, 82d0b76): since plan 04 (`@theme inline`, e50e7b8) the three hand-written rules `.bg-destructive`, `.bg-destructive/90`, `.hover:bg-destructive/90` in app.css `@layer utilities` keep them there; do not delete them, and do not use `bg-destructive` for a tint (use `/5`, `/10`, which read `--destructive`). Plan 04 open notes: 2FA challenge page not captured; no axe run with an open menu; the focused skip link covers « Tableau de bord » in the header. Also fixed during execution: `/courses/:id/outline` 500 (2e75972). Plan 05 (batch 2a, bdcffe7, ce959fe, 8705fa8): login/register carry the header, h1 and linked field errors; home gets Progress, soft badges, S-1 status, interactive cards; the teacher home block now gets the real course status (was hard-coded « Actif »). Gates: unit+functional 729/729, browser 129/129. Open: login/register server errors still in English (todo). Plan 06 (batch 2b, 238a19b, e015a35, cf9fe5a, aa75913): catalogue on S-1 with soft badges, interactive cards, EmptyState and aria-current pagination; S-2 in StatusBadge (draft soft-warning, hidden soft-accent); learn.tsx split into `components/learn/outline-nav.tsx` + `page-edit-panel.tsx` (721 → 554 effective lines, 0 tsc errors), main landmark, shared alerts. Owner amendment: the learner sidebar current item is a teal tint (`bg-primary/10`) + inset left bar + `aria-current`, no longer coral (all pairs AA, see 03.2-06-SUMMARY); no other menu used the coral current-item pattern. Gates: unit+functional 729/729, browser 131/131. Open: raw English permission and course levels (deferred-items).

Phase 3 complete on 2026-11-28: 6/6 plans, owner checkpoint « approved » (teacher card hiding kept), review CR-01 + WR-01/02/03/05 fixed (12-month contact purge in nightly trash:purge, guest messages deleted with the account e-mail, background SMTP send, bounded integer query params, no real mail in specs), manager card wording fixed; verification human_needed (proxy IP, production SMTP, CI a11y). EVAL-01..03 and CONTACT-01..03 complete. Unit+functional 729/729.

Phase 3.1 complete on 2026-11-28: 11/11 plans, owner walkthrough « approuved », verification passed (D-14 gap closed). StatCard/MetricCard/EmptyState/StatusBadge/ActionCard merged at identical rendering; French public /showcase rebuilt from the real components with every ui variant (D-14); course-editor.tsx 1101 → 302 lines; max-lines warning at 600 (5 warnings left). Review WR-01 fixed (group/grouping delete endpoints). Also: enrolment methods/groups 500 fixed (render paths), links from the course page, edit page and participants tab, demo manager manages MATH101/BUS101. Gates: unit+functional 721/721, browser 112/112, accessibility 17/17. Open: category edit page never built; enrolment-method forms not tested end to end; deferred contrast/`dark:` list → Phase 3.2.

Phase 6 complete on 2026-11-26: 18/18 plans, owner walkthrough « approuvé », verification human_needed (no code gap; PG/MySQL CI and post-deploy sharp/outbound HTTP checks open). Gate lint/typecheck/check:debt/build green, unit+functional 665/665, browser 106/108 (2 load timeouts green on rerun). Review WR-01..03 fixed, IN-01..05 accepted. Post-deploy: 5 migrations, 14 packages (sharp), seed now needs sharp.

Phase 5.4 complete on 2026-11-21: owner walkthrough « approuvé », verification passed 6/6 (+TRASH-04), gate lint/typecheck/check:debt/build green, unit+functional 548/548, full seeded browser suite 81/81 (local chromium, SQLite). Review WR-01 (stale untracked props during saves) and WR-02 (draft titles linked to a 404) fixed after the gate; regression 548/548 + browser 33/33. Open: no browser test for WR-01; review IN-01..06 deferred; CI on PostgreSQL/MySQL and e2e not run. Post-deploy: no migration, no dependency, no seed.

Phase 5.3 complete on 2026-11-21: owner walkthrough « approuvé pour 5.3 », verification passed 10/10, review CR-01 (builder leave guard skipped by the edit-mode POST) and WR-01 (switch shown to non-staff course editors) fixed, gate 538/538. Open: no browser test for CR-01 (manual check: pending builder save, flip the switch off, expect the leave prompt); review IN-01..04 deferred; deferred §4 may already be fixed by 915df7e (unchecked); CI e2e on PostgreSQL for the browser rows; deferred-items §4/§5 (SQLite boolean cases, green contrast, menu focus).

Phase 5.2 complete on 2026-11-18: owner walkthrough « approuvé », code review CR-01 (restore position) and WR-01 (retention without cron) fixed, verification `human_needed` with no code gap. Open: `05.2-HUMAN-UAT.md` (4 pending) — CI after the push, MariaDB migrations and trash round trip, re-check of walkthrough steps 3/6/7 after the CR-01 change, Infomaniak nightly cron. Review info items IN-01..07 deferred (IN-04 is intended, D-08). 5.2 post-deploy: the build runs the migrations; a nightly `node ace trash:purge` is needed to enforce the retention on every course (without it only a course whose trash is opened is purged).

Open items from Phase 2: `02-HUMAN-UAT.md` (4 pending) — CI on postgres/mysql, DEBT-08 production
gate (sql_mode, phone-length query, `pii:scan`; `PII_DECRYPT_STRICT` stays off until clean), browser
accessibility suite incl. the 403 page, manual check of `/courses/:id/enroll` and `/courses/:id`.
Out of scope for Phase 2 (see `02-REVIEW.md`): CR-01 instructor PII in page props, CR-04 GDPR export
queries `submissions.user_id`, CR-05 decrypted PII in `audit_logs`, CR-06 `maxStudents` oversell,
20 warnings. Todo: `course-creation-requests-with-save-and-publish-buttons` (Q4, deferred).

Open items from Phase 1: `01-HUMAN-UAT.md` (2 pending) — deliberately-red PR and required-check
names. Green CI on postgres/mysql/sqlite proven 2026-10-19 (push run of e4f777d).

Open items from Phase 4: `04-HUMAN-UAT.md` test 2 skipped — storage persistence across a redeploy,
re-test at first deployment with `CONTENT_STORAGE_PATH` on persistent storage. Out-of-scope
observations OBS-03 (legacy `file_url` seed data → Phase 7) and header dropdown hydration/`asChild`
warnings remain open; OBS-01/02/04 fixed.

Progress (12-phase roadmap): [###.......] 25% (3/12 phases)

> **Important:** the 0% figure measures the *content milestone roadmap only*.
> The product itself is substantially built — see "Codebase Reality Check" below.
> Do not assume a greenfield codebase when planning.

## Codebase Reality Check

*Verified 2026-10-09 by direct inspection of the working tree.*

### Shipped and working

| Domain | State |
|---|---|
| Auth | email/password, 2FA TOTP, OAuth Google + GitHub, rate limiting |
| Authorization | RBAC (admin/manager/teacher/student) via `role_middleware`, `course_permission` model |
| Courses | CRUD, categories (tree), modules, contents, outline, learn view |
| Enrollments | multiple methods, requests, cohorts, groups, groupings, bulk import |
| Assessment | assignments with rubrics, submissions, gradebook with grade categories |
| Admin | app settings, menus/menu items/locations, audit logs, user management |
| Compliance | GDPR (consent versioning, export, account deletion), PII encryption |
| Platform | PWA, a11y (jsx-a11y + axe-core), CSP, multi-tenancy, multi-DB (PG/MySQL/MariaDB/SQLite) |
| CI/CD | GitHub Actions: CI, E2E, code quality, CodeQL; Infomaniak deployment documented |

Scale: 25 Lucid models, 16 controllers, 31 migrations, ~99 commits.

### Already built, contrary to roadmap assumptions

The roadmap was written as if phases 2 and 7 were greenfield. They are not:

- `app/controllers/course_contents_controller.ts` (522 lines) already implements
  `builder`, `learn`, `outline`, module CRUD, content CRUD, `reorderModules`,
  `reorderContents`, `updateProgress`, `markComplete`, `getCourseProgress`.

- Routes for all of the above are wired in `start/routes.ts` (lines ~292–345).
- `inertia/pages/courses/builder.tsx` (454 lines), `learn.tsx`, `outline.tsx` exist.
- `content_progress` model + migration exist.
- `course_content.ts` already declares content types:
  `page | file | video | link | assignment | quiz`.

**Implication for Phase 2 (Builder UI):** it is a *replacement/upgrade*, not a build
from zero. The current builder uses dialog-based forms; reordering endpoints exist
but there is no drag-and-drop UI.

**Implication for Phase 7 (Engagement Tracking):** backend tracking largely exists;
the gap is the teacher-facing completion view and consistent per-content-type
completion triggers.

### Genuinely missing (roadmap still valid here)

- `ContentFile` model and `FileStorageService` — Phase 1 is accurate, nothing exists.
- No `dnd-kit` dependency → no drag-and-drop.
- No `tiptap` (or any WYSIWYG) dependency → Page content is plain.
- No `react-dropzone` / upload pipeline → File content type is non-functional.
- No `.mbz` parsing — Moodle import is entirely unstarted.

### Health signals

- `bun run typecheck` — **passes clean**.
- `bun run lint` — **passes clean** as of `af99ea1` (2026-10-09). The previous
  17 errors were resolved: the 16 `eqeqeq` hits were *all* intentional nullish
  checks (`!= null` / `== null`) in Lucid `prepare`/`consume` column hooks, so
  the fix was the standard `{ null: 'ignore' }` rule option, **not** a rewrite
  to strict equality (which would have dropped `undefined` handling). The
  prettier error was auto-fixed.

- **Refactor opportunity found while fixing lint:** `app/helpers/json_column.ts`
  exports `jsonColumnConfig`, but 8 `@column({ prepare, consume })` blocks
  duplicate it verbatim across `assignment.ts`, `bulk_enrollment_log.ts` (×2),
  `course_content.ts`, `submission.ts` (×3). Byte-identical logic, ~48 lines of
  duplication. Good candidate for a Phase 1 plan — deliberately *not* done as a
  drive-by.

- `as any` occurrences: 16 across 7 files (`handler.ts` ×5, `user.ts` ×3,
  `course.ts` ×2, `course_category.ts` ×2, `course_contents_controller.ts` ×2,
  `cohort.ts` ×1, `dashboard_controller.ts` ×1).

- Tests: 5 Playwright browser specs (`auth`, `grades`, `navigation`,
  `user_management`, `accessibility`). Functional tests are **disabled**
  (`tests/functional/grades.spec.ts.skip`). No unit tests.

- `app/policies/` does **not exist** — authorization is scattered across
  middleware and inline controller checks.

- `app/validators/` covers only 5 domains (auth, course, course_content,
  profile, user) out of 16 controllers.

## Performance Metrics

**Velocity:**

- Total plans completed: 56
- Average duration: -
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01 | 5 | - | - |
| 04 | 1 | - | - |
| 2 | 16 | - | - |
| 5 | 10 | - | - |
| 05.1 | 6 | - | - |
| 6 | 18 | - | - |

**Recent Trend:**

- Last 5 plans: -
- Trend: N/A (no completed plans under GSD yet)

*Updated after each plan completion*
| Phase 04 P01 | 11min | 3 tasks | 11 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- 2026-10-09: Tech debt remediation takes priority over the content milestone
  after the ~4-month dormancy. Scope = tiers A (code health), B (stubbed
  features), C (hardening). Tier D (performance: indexes, N+1, role cache) is
  deliberately deferred until there is real traffic to measure.

- 2026-10-09: Tech debt structured as integer phases 1-3 prepended to the
  roadmap, not as a separate milestone. GSD forbids decimal insertion before
  Phase 1, so the content phases were renumbered 1-9 -> 4-12. Safe because zero
  plans had been executed.

- [Phase 04]: 04-01: Content file downloads require auth + per-course authorization (admin, course staff via hasPermission view, or active/completed enrollment on published+available content); orphan files admin-only
- [Phase 04]: 04-01: Content blobs stored outside webroot at storage/content_files/{sha256[0:2]}/{cuid}.{ext}, deduped by UNIQUE checksum; DB stores POSIX relative path

### Roadmap Evolution

- Phase 1 added: Code Health Baseline (tech debt tier A)
- Phase 2 added: Security and Correctness Hardening (tech debt tier C)
- Phase 3 added: Complete Stubbed Features (tech debt tier B)
- Phases 1-9 renumbered to 4-12 (content milestone shifted, no work lost)
- Phase 5 (ex-2, Builder UI) rescoped: upgrade of existing builder, not greenfield
- Phase 10 (ex-7, Engagement Tracking) rescoped: backend already exists, gap is
  per-type triggers + teacher view

- Phase 12 (ex-9, Permissions) now depends on the Phase 2 policy layer

- Phase 05.3 inserted after Phase 5.2 (2026-11-10): Header user zone and site administration hub, Moodle-style header (admin shortcut, course search, placeholder bell and messages, avatar caret, edit-mode switch) and a site administration hub

- Phase 05.4 inserted after Phase 5.3 (2026-11-12): Editable course page in edit mode, Moodle-style in-place editing merging the course page and the builder; 5.3 cross-course redirect dropped

### Pending Todos

- ~~`docs/DEPLOYMENT_TROUBLESHOOTING.md` untracked~~ — reviewed for secrets
  (only placeholders: `<votre-domaine>`, `m0n$Pa#sword` as an escaping example),
  committed 2026-10-09.

- ~~Commit the 2026-10-09 planning restructure~~ — done 2026-10-09.
- ~~Lint quick win~~ — done, `af99ea1`.
- Dedupe the 8 inline JSON column configs onto `jsonColumnConfig` (see Health
  signals). Fold into Phase 1 planning.

- Rethink how HTML is authored and styled in course activities (authoring
  model, theme vs inline styling, light/dark accessibility). Provisional
  sanitizer allow-list shipped 2026-11-17 as a security patch. Fold into the
  Phase 6 discussion. See
  `todos/pending/2026-11-17-rethink-html-handling-in-course-activities.md`.

- Security audit 2026-11-19: 4 production checks, 6 high, 14 medium, 17 low
  findings to fix and deploy (backlog Phase 999.1). Do the production checks
  first (seeded `@edonis.test` accounts, `NODE_ENV`, proxy IP). See
  `phases/999.1-security-audit-remediation/999.1-AUDIT-FINDINGS.md`.

### GSD Tooling Notes (2026-10-09)

- Active GSD install: `~/.claude/get-shit-done/` at **v1.42.3** (= npm latest,
  confirmed via `node ~/.claude/get-shit-done/bin/check-latest-version.cjs`).
  This is what the 67 `gsd-*` skills resolve against. No update needed.

- **Resolved:** the second copy at `~/.config/opencode/get-shit-done/` was stale
  at v1.11.1 (old GSD v1 layout). It is now also at **v1.42.3**, so both runtime
  roots are aligned. No divergence left to work around.

- **Correction to an earlier note:** `gsd-sdk` is not missing — in v1.42.3 the CLI
  is `~/.claude/get-shit-done/bin/gsd-tools.cjs`. The workflow docs still use the
  older `gsd-sdk query <x>` naming. Real commands include `phase`, `state`,
  `roadmap`, `requirements`, `milestone`, `progress`. Invoke via
  `node ~/.claude/get-shit-done/bin/gsd-tools.cjs <command>` (not on PATH).
  The 2026-10-09 restructure was done manually but follows the same file formats.

### Blockers/Concerns

Full inventory in `.planning/codebase/CONCERNS.md`. Highest-signal items:

**Functional gaps (features that look shipped but are not):**

- `evaluations_controller.ts` is a stub — returns `pendingEvaluations: []` and
  zeroed stats. Teachers cannot see work awaiting grading.

- Contact form (`inertia/pages/pages/contact.tsx`) has UI but no backend action;
  the route maps to `PagesController.contact` which only renders.

**Correctness / safety:**

- Enrollment counters (`enrolledCount`, `currentEnrollments`) incremented manually
  without transactions — can drift.

- `encryption_service.ts` returns the raw value when decryption fails, silently
  masking corruption.

- Category tree building has no cycle detection — potential infinite loop.
- Input validation coverage incomplete; authorization checks not applied uniformly.

**Performance:**

- N+1 / preload-before-filter in `courses_controller.ts` listing.
- 4-level nested preload in course show.
- Missing composite indexes on `(course_id, status)`, `(user_id, created_at)`,
  `(course_id, user_id)`, `(is_published, created_at)`.

- Roles reloaded from DB on every request (no cache).
- Local Windows env: node ace processes segfault on exit (139); node ace test can report exit 1 with lost output. See .planning/phases/04-content-foundation/deferred-items.md

## Session Continuity

Last session: 2026-11-05T07:38:11.691Z
Stopped at: Phase 5.2 UI-SPEC approved
restructure committed; lint baseline brought to zero errors (`af99ea1`).
Working tree is clean. Ready to plan Phase 1.
Resume file: .planning/phases/05.2-trash-and-soft-delete/05.2-UI-SPEC.md

**To resume, in order:**

1. Plan Phase 1 (Code Health Baseline) — `/gsd:plan-phase 1`. Three plans are
   sketched in ROADMAP.md: lint cleanup, `as any` removal, functional test
   re-enable. **Rescope note:** the lint plan is now largely satisfied; the live
   work in that slot is the `jsonColumnConfig` dedup (8 call sites) plus keeping
   lint green in CI.

2. `as any` removal: 16 occurrences across 7 files — `handler.ts` ×5, `user.ts`
   ×3, `course.ts` ×2, `course_category.ts` ×2, `course_contents_controller.ts`
   ×2, `cohort.ts` ×1, `dashboard_controller.ts` ×1.

3. Re-enable `tests/functional/grades.spec.ts.skip`; there are still no unit
   tests at all.

4. Do not start Phase 4 (Content Foundation) before Phases 1-3 — the debt-first
   ordering is a deliberate decision, see Decisions above.

---
*Last updated: 2026-10-09 — GSD verified v1.42.3, planning committed, lint baseline green*
