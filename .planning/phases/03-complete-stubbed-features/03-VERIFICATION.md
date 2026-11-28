---
phase: 03-complete-stubbed-features
verified: 2026-11-28T13:10:00Z
status: human_needed
score: 6/6 roadmap success criteria verified; 1 plan must-have (03-06 truth 3) failed
overrides_applied: 0
gaps:
  - truth: "No dashboard text promises a global view or an undelivered module (03-06 must-have, derived from D-03)"
    status: failed
    reason: >
      The manager card « Superviser les cours » / « Voir les cours de la filière » (inertia/pages/dashboard.tsx ~l.156)
      promises a filière (category) view. No such view exists: scopeVisibleCourses gives a manager only the courses
      they own or hold a permission on, and 03-CONTEXT lists category-level manager permissions as a deferred idea.
      The 03-06 automated check only grepped fixed strings (« Superviser les évaluations », « bientôt »,
      « Corriger les devoirs ») and the plan told the executor to leave this card untouched, so the check passed
      while the truth fails.
    artifacts:
      - path: "inertia/pages/dashboard.tsx"
        issue: "Manager card description « Voir les cours de la filière » (and arguably title « Superviser les cours ») promises a category-scoped supervision the backend does not deliver"
    missing:
      - "Reword the manager /courses card to what it delivers, e.g. title « Mes cours » / description « Cours que je gère »"
---

# Phase 3: Complete Stubbed Features Verification Report

**Phase Goal:** Nothing in the UI promises a capability the backend does not deliver
**Verified:** 2026-11-28
**Status:** gaps_found (one-line copy gap; an override is possible, see the end of this report)
**Re-verification:** No, this is the initial verification

## Goal Achievement

### Observable Truths (roadmap success criteria + plan must-haves)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1 / EVAL-01: Teacher sees submissions awaiting grading, scoped to courses they instruct | VERIFIED | `EvaluationsController.index` authorizes `viewEvaluations`, scopes via `scopeGradableCourses` (owner OR edit/manage permission, admin-only bypass), lists `status = submitted`, published assignments, sections not in the trash. Specs `evaluations.spec.ts` l.155, 175, 197, 217, 391 |
| 2 | SC2 / EVAL-02: Accurate total / pending / graded counts | VERIFIED | GROUP BY status over the unfiltered scope; pending = submitted, graded = everything else apart from drafts (graded + returned), total = pending + graded. Spec l.239 asserts `{pending:22, graded:3, total:25}`, the invariant, and that page 2 keeps the same stats; l.257 checks that filters never change the counters |
| 3 | SC3 / EVAL-03: Navigate from the list into the grading view | VERIFIED | `evaluations/index.tsx:247` `href={/grades/courses/${row.course.id}}`; spec l.428 opens each row's gradebook and gets the instructor view (D-07: the gradebook is read-only, and grade entry is deferred by decision) |
| 4 | SC4 / CONTACT-01: Contact form posts to a validated backend endpoint | VERIFIED | `contact.tsx` `post('/contact', …)`; route `POST /contact` → `PagesController.storeContact` → `contactValidator` (lengths, e-mail, CR/LF rejected in name/subject, honeypot); CSRF enforced (spec l.86) |
| 5 | SC5 / CONTACT-02: Submission persisted and notifies the configured address | VERIFIED | `ContactMessage.create` runs before any notification; `MailService.background` sends to `AppSetting.contactEmail`, with the visitor in Reply-To; `notified_at` is set on success; failures are logged by row id only. Specs l.55, 74, 184, 205, 226, 255, 271 |
| 6 | SC6 / CONTACT-03: Contact endpoint is rate-limited | VERIFIED | `contactThrottle` = 5 per 10 min per IP, blocked 15 min, applied on the route (`start/routes.ts:79`); spec l.143 gets 429 on the 6th POST |
| 7 | D-04: student / manager / teacher with no gradable course get 403; guests go to login | VERIFIED | `viewEvaluations` policy; specs l.119-148, plus dashboard.spec |
| 8 | D-03: only admins get the global view; no manager rule in CoursePolicy | VERIFIED | `scopeGradableCourses` checks only for `admin`; `viewGradebook*` unchanged (edit permission); spec l.175 |
| 9 | D-05/D-06: oldest first, 20 per page, course/assignment filters, sort by date asc/desc, student, assignment; validated query; `''` means no filter | VERIFIED | Controller + `evaluationIndexQueryValidator`; specs l.239, 257, 274, 312, 346 |
| 10 | Dashboard shows the Évaluations card only to users allowed to open /evaluations | VERIFIED | `DashboardController` `canViewEvaluations` from `allows('viewEvaluations')`; both cards gated; dashboard.spec 6 cases |
| 11 | No dashboard text promises a global view or an undelivered module (03-06) | FAILED | « Évaluations » cards reworded and the « bientôt » sentence removed, BUT the manager card « Superviser les cours — Voir les cours de la filière » promises a filière view that does not exist (D-03, deferred category permissions; `scopeVisibleCourses` l.173-180) |
| 12 | Contact page shows only the configured e-mail, no fake phone or address, nothing logged to the console | VERIFIED | `contact.tsx` renders the card only when `appSettings.contactEmail` is set; no `console` calls |
| 13 | GDPR: export includes contact messages and submissions; deletion removes them (by user_id or account e-mail); 12-month purge; privacy text | VERIFIED | `account_controller.ts` l.68-95, 172; `ContactMessagePurgeService` run by `trash:purge`; `privacy.tsx` l.93; `contact_message_purge.spec.ts` |
| 14 | Seeded teacher sees pending submissions | VERIFIED (owner) | Seeder `student_enrollment_seeder.ts`; 03-06 owner checkpoint approved 2026-11-28 |

**Score:** 6/6 roadmap success criteria; 13/14 merged must-haves (1 failed copy item).

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `app/controllers/evaluations_controller.ts` | VERIFIED | Substantive and wired to route `evaluations.index` |
| `app/policies/course_policy.ts` (`viewEvaluations`, `scopeGradableCourses`) | VERIFIED | Used by the controller and dashboard |
| `app/validators/listing.ts` (`evaluationIndexQueryValidator`) | VERIFIED | Bounded integers, `withoutDecimals` (WR-03) |
| `inertia/pages/evaluations/index.tsx` | VERIFIED | Typed props, stats, filters, sort, pagination, row links |
| `app/controllers/pages_controller.ts#storeContact` | VERIFIED | Persist first, notification in the background |
| `app/validators/contact.ts` | VERIFIED | |
| `database/migrations/1795717984831_create_contact_messages_table.ts`, `app/models/contact_message.ts` | VERIFIED | |
| `app/services/mail_service.ts` | VERIFIED | null transport when SMTP_HOST is unset; short timeouts |
| `start/limiter.ts#contactThrottle` | VERIFIED | Wired in routes |
| `inertia/pages/pages/contact.tsx` | VERIFIED | Real `post('/contact')`, honeypot, flash via the AppHeader `FlashMessages` |
| `app/services/contact_message_purge_service.ts` + `commands/trash_purge.ts` | VERIFIED | CR-01 fix |
| `inertia/pages/dashboard.tsx` | PARTIAL | Evaluations gating is fine; the manager courses card copy is the gap |

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| Evaluations page row | `/grades/courses/:id` | `<Link href>` l.247 | WIRED |
| `EvaluationsController` | `scopeGradableCourses` | import + call | WIRED |
| Dashboard | `viewEvaluations` | `bouncer.allows` → `canViewEvaluations` prop | WIRED |
| Contact form | `POST /contact` | `useForm.post` | WIRED |
| `storeContact` | `contact_messages` | `ContactMessage.create` | WIRED |
| `storeContact` | SMTP | `MailService.background` → `transport.sendMail` to `AppSetting.contactEmail` | WIRED (live SMTP needs a human check) |
| Route | `contactThrottle` | `.use(contactThrottle)` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| `evaluations/index.tsx` | `stats`, `submissions` | Lucid queries on submissions/assignments/courses in the controller | Yes (specs assert values) | FLOWING |
| `contact.tsx` | `contactEmail` | `appSettings` shared prop (config/inertia.ts) | Yes | FLOWING |
| `dashboard.tsx` | `canViewEvaluations` | Policy query | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Unit + functional suite, including evaluations/contact/dashboard/purge specs | `NODE_ENV=test DB_FILENAME=./tmp/wv3.sqlite3 PORT=3661 CONTENT_STORAGE_PATH=./tmp/storage-v3 node ace test unit functional` | 729 passed (729), 25 s | PASS |
| Browser a11y cases for /evaluations and /contact | not rerun (caller's 3.1-end gate: browser 112/112; cases exist at `tests/browser/accessibility.spec.ts:458,468`) | n/a | SKIP (relies on the caller's run) |

### Probe Execution

None declared (no `scripts/*/tests/probe-*.sh`, and no `probe-` reference in the 03 PLANs).

### Requirements Coverage

| Requirement | Description | Status | Evidence |
|-------------|-------------|--------|----------|
| EVAL-01 | Teacher sees submissions awaiting grading, scoped to their courses | SATISFIED | Truths 1, 7, 8 |
| EVAL-02 | Accurate total / pending / graded counts | SATISFIED | Truth 2 |
| EVAL-03 | Navigate from the list into the grading view | SATISFIED | Truth 3 (read-only gradebook per D-07) |
| CONTACT-01 | Posts to a backend endpoint with server-side validation | SATISFIED | Truth 4 |
| CONTACT-02 | Persisted and notifies the configured address | SATISFIED in code; production SMTP still needs a human check | Truth 5 |
| CONTACT-03 | Rate-limited | SATISFIED; per-IP effectiveness behind the proxy needs a human check | Truth 6 |

No orphaned requirements: REQUIREMENTS.md maps exactly these six IDs to Phase 3. They are still `[ ]` / `Pending` in REQUIREMENTS.md; the orchestrator should update them.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (phase-touched files) | none | TBD/FIXME/XXX | none | Debt-marker gate clean |
| `inertia/pages/dashboard.tsx` | ~156 | Copy promising an undelivered filière view | Gap | See gaps |
| all throttled routes | n/a | 429 answers plain text, not the Inertia page | Info | Already tracked in `deferred-items.md` |
| evaluations list | n/a | Unenrolled students' submissions are listed, but the gradebook hides them (WR-04) | Info | Accepted limit (03-REVIEW resolution) |

### Out of Phase-Contract Scope (reported, not counted as gaps)

The roadmap goal reads literally as "nothing in the UI promises…", but the phase contract (6 SCs, EVAL/CONTACT IDs) and the 03-CONTEXT boundary ("Two stubs are completed") limit it to the evaluations and contact stubs. The two stubs below predate the phase and fall outside that contract, so I report them rather than blocking on them. **No later phase covers either one.** Phase 12 « Permissions and Polish » is too vague to match under the conservative-deferral rule, so I did not move them to `deferred:`. Recommend backlog todos.

1. **Category edit page missing (more severe: a live broken link).** `admin/categories/index.tsx:104` links to `/admin/categories/:id/edit`, the route exists, and `CategoriesController.edit` renders `admin/categories/edit`. But `inertia/pages/admin/categories/` holds only `index.tsx` and `create.tsx`. On the client, `resolvePageComponent` throws `Page not found`; in SSR the glob lookup returns undefined. The admin hits an error page. `withInertia()` functional tests cannot catch this because they never resolve the component.
2. **Course page « Participants » tab placeholder.** `courses/show.tsx:500` « La liste des participants sera affichée ici ». Introduced by `12d31b8` (pre-phase); the tab label promises a list that is not rendered.

### Human Verification Required (carried from 03-HUMAN-UAT.md, still pending)

1. **Per-IP limits behind the Infomaniak proxy.** In production, check `SELECT DISTINCT ip_address FROM audit_logs WHERE action LIKE 'user.login%'`. If all rows share one private IP, contact/login/register limits are site-wide, and `trustProxy` must be set.
2. **Production e-mail.** Set the SMTP_* and MAIL_FROM_ADDRESS variables on Infomaniak, submit the form, and confirm delivery (Reply-To = visitor) and that `notified_at` is set.
3. **Browser a11y suite.** The caller reports 112/112 at the end of 3.1, including the evaluations/contact cases; this verifier did not rerun it.

### Gaps Summary

All six roadmap success criteria and all six requirements are met in code, and the full unit+functional suite passes (729/729, rerun here). The only failing must-have is a copy item in a file this phase edited. The manager dashboard card « Voir les cours de la filière » promises the category-scoped view that D-03 explicitly says does not exist, and the 03-06 grep-based check could not catch it. The fix is a one-line reword.

**This may be intentional.** 03-06 told the executor to leave the card untouched. If the owner accepts it, add to the frontmatter:

```yaml
overrides:
  - must_have: "No dashboard text promises a global view or an undelivered module"
    reason: "« Superviser les cours / Voir les cours de la filière » left as is on purpose; will be reworded with the category-permission work or Phase 3.2"
    accepted_by: "<owner>"
    accepted_at: "<ISO timestamp>"
```

With that override the status becomes `human_needed`, because of the three pending HUMAN-UAT items above.

---

_Verified: 2026-11-28_
_Verifier: Claude (gsd-verifier)_

## Gap closure (2026-11-28)
The manager card wording gap is fixed (8089193: « Mes cours » / « Cours que je gère »). Remaining items are human checks in 03-HUMAN-UAT.md (proxy IP per-IP throttle, production SMTP delivery, browser a11y run in CI). Out of scope, tracked as todos: category edit page, participants tab list (3ac941b).
