---
phase: 03-complete-stubbed-features
reviewed: 2026-11-28T12:00:00Z
depth: standard
files_reviewed: 22
files_reviewed_list:
  - app/controllers/account_controller.ts
  - app/controllers/dashboard_controller.ts
  - app/controllers/evaluations_controller.ts
  - app/controllers/pages_controller.ts
  - app/models/contact_message.ts
  - app/policies/course_policy.ts
  - app/services/mail_service.ts
  - app/validators/contact.ts
  - app/validators/listing.ts
  - database/migrations/1795717984831_create_contact_messages_table.ts
  - database/seeders/student_enrollment_seeder.ts
  - inertia/pages/admin/settings.tsx
  - inertia/pages/courses/trash.tsx
  - inertia/pages/dashboard.tsx
  - inertia/pages/evaluations/index.tsx
  - inertia/pages/pages/contact.tsx
  - inertia/pages/pages/privacy.tsx
  - start/env.ts
  - start/limiter.ts
  - start/routes.ts
  - tests/functional/contact.spec.ts
  - tests/functional/helpers/factories.ts
findings:
  critical: 1
  warning: 5
  info: 4
  total: 10
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-11-28
**Depth:** standard
**Files Reviewed:** 22 (range `c77be58..99580c1` on app/config/database/inertia/start/tests, plus `2fd3a05`)
**Status:** issues_found

Line numbers refer to the files at `99580c1`.

## Summary

The authorization model matches D-02/D-03/D-04: `scopeGradableCourses` keeps admin as the only unrestricted role, wraps the owner/permission OR in one grouped clause, and matches `hasPermission(user, 'edit')` and `viewGradebookAsInstructor` exactly. `viewEvaluations` reuses the same scope, so the 403 rule, the dashboard gate and the listing cannot drift apart. The counters run on the whole scope, ignore filters and pagination, leave out drafts, and keep `total = pending + graded` by construction. Every value in the status enum (`draft|submitted|graded|returned`) is handled. The trashed-section filter is grouped (`whereNull OR NOT IN`), so it cannot leak out of the scope. It matches `hideTrashedSections` in the gradebook. Sort columns are mapped from enums, so the query string cannot inject SQL. The course and assignment filters only narrow the scoped query, so an out-of-scope id returns an empty list, not foreign data. The list DTO is explicit.

On the contact endpoint, the message is stored before anything is sent. CR/LF is refused in `name` and `subject`, and `email` must pass `email()`. The honeypot answers exactly like a success and stores nothing. The route is CSRF-protected and throttled per IP. From is the authenticated mailbox and Reply-To is the visitor. Logs carry only the row id. SMTP timeouts are set. GDPR export and deletion cover the messages tied to `user_id`.

The open problems:
- The privacy page promises 12-month retention, but nothing deletes old messages (BLOCKER).
- The privacy page also says messages are "supprimés avec votre compte", which only holds for messages sent while logged in.
- Mail is sent inside the request, so a slow SMTP server can hold it for 35 s or more.
- The query-string ids and page have no upper bound and accept decimals.
- The list links to a gradebook that hides unenrolled students.
- The contact tests can send real e-mail.
- A user who is both manager and teacher sees the Evaluations card twice (Info).

## Critical Issues

### CR-01: Privacy page promises 12-month retention, nothing purges contact messages

**File:** `inertia/pages/pages/privacy.tsx:94-98`, `database/migrations/1795717984831_create_contact_messages_table.ts:7`
**Issue:** The public privacy policy says contact messages (name, e-mail, subject, message, IP) "sont conservés 12 mois". The migration comment says the same. No command, scheduler or query anywhere deletes `contact_messages` rows. `grep -rn ContactMessage app commands start` finds only the create, the export and the account-deletion delete. Guest messages, which are most of them, have no `user_id`, so account deletion never reaches them either.
**Failure scenario:** A visitor writes in November 2026 and never creates an account. In 2028 the row, with name, e-mail, free text and IP, is still in the database. The published policy is false, which breaks GDPR art. 5(1)(e) (storage limitation) and the transparency duty. The `idx_contact_messages_created_at` index was added for a purge that was never written.
**Fix:** Add an ace command modelled on `commands/trash_purge.ts` and schedule it (cron on Infomaniak):
```ts
// commands/contact_messages_purge.ts
const cutoff = DateTime.now().minus({ months: 12 }).toSQL()
const deleted = await ContactMessage.query().where('created_at', '<', cutoff).delete()
this.logger.info(`purged ${deleted} contact messages older than 12 months`)
```
Add one functional test (a 13-month-old row is removed, an 11-month-old row is kept). Alternatively, drop the retention promise from the privacy page until the purge exists.

**Note:** this gap is recorded as Assumption A5 in `03-RESEARCH.md:396,499` and as a follow-up in `03-05-SUMMARY.md:23,69`. It stays a BLOCKER because the public privacy page states the retention as fact today, and no purge runs outside the repo.

## Warnings

### WR-01: Account deletion misses the user's guest messages, so the privacy text overclaims

**File:** `app/controllers/account_controller.ts:168`, `inertia/pages/pages/privacy.tsx:96-97`
**Issue:** Deletion removes only `where('user_id', user.id)`. Messages the same person sent as a guest, before signing up or while logged out, stay in the table with their name and e-mail. The privacy page states without qualification that messages "sont inclus dans l'export de vos données et supprimés avec votre compte".
**Failure scenario:** A user contacted support as a guest, then created an account and deleted it with "right to be forgotten". Their name, e-mail, message and IP are still stored.
**Fix:** On deletion, also delete by the address captured before anonymization. This is safe because it only removes data. Do NOT export by e-mail: e-mail ownership of guest rows is not proven.
```ts
const originalEmail = user.email // read before the anonymization block
await ContactMessage.query()
  .where('user_id', user.id)
  .orWhereRaw('LOWER(email) = ?', [originalEmail.toLowerCase()])
  .delete()
```
Also reword the privacy text to "les messages envoyés depuis votre compte sont inclus dans l'export…".

### WR-02: SMTP send is awaited inside the request, so a slow server holds it for 35 s or more

**File:** `app/controllers/pages_controller.ts:53-60`, `app/services/mail_service.ts:18-20`
**Issue:** `sendMail` is awaited before the redirect. Worst case is about 10 s to connect, plus 10 s for the greeting, plus a 15 s idle socket timeout that restarts after each SMTP step. So a stalled Infomaniak server holds the request for 35 s or more. The visitor sees a frozen "Envoyer" button and may resubmit, which burns throttle slots and creates duplicate rows.
**Failure scenario:** The SMTP host blackholes port 587 (firewall change). Every contact POST takes over 20 s, and the visitor clicks again. The 5-per-10-minutes throttle then blocks a legitimate visitor after 2 or 3 tries.
**Fix:** Send after the response, since the row is already persisted and the visitor's answer does not depend on the send:
```ts
session.flash('success', CONTACT_SUCCESS)
response.redirect().back()
void notify(message, payload).catch(() => {}) // notify() holds the current try/catch + notifiedAt update
return
```
Or at least cut the timeouts to about 5 s each. The `notifiedAt IS NULL` rows already let a later retry find unsent messages.

### WR-03: Evaluations query-string ids and page are unbounded and accept decimals

**File:** `app/validators/listing.ts:55-57`
**Issue:** `page`, `courseId` and `assignmentId` are `vine.number().min(1)` / `.positive()`, with no `.withoutDecimals()` and no max. `?courseId=1e20` passes validation and goes to the database as an integer comparison. On PostgreSQL this likely fails with "value out of range for type integer" and returns a 500 instead of a validation error (not reproduced here). `?page=1.5` gives `offset = 10` and `meta.currentPage = 1.5`. `?page=1e30` produces an absurd OFFSET.
**Failure scenario:** `?page=1.5` silently skips 10 rows and reports page 1.5. A crafted out-of-range id likely returns a 500 on PostgreSQL instead of a validation redirect.
**Fix:**
```ts
page: vine.number().withoutDecimals().min(1).max(100_000).parse(emptyToNull).optional().nullable(),
courseId: vine.number().withoutDecimals().positive().max(2_147_483_647).parse(emptyToNull).optional().nullable(),
assignmentId: vine.number().withoutDecimals().positive().max(2_147_483_647).parse(emptyToNull).optional().nullable(),
```
The same pattern exists in the older validators at lines 17-18 and 32-34, so fix them together.

### WR-04: The list shows submissions the linked gradebook cannot show (unenrolled students)

**File:** `app/controllers/evaluations_controller.ts:42-44`, against `app/controllers/grades_controller.ts:123-135`
**Issue:** The evaluations scope counts and lists every non-draft submission of a scoped assignment, whether or not the student is still enrolled. The row links to `/grades/courses/:id` (D-07). Its instructor view lists students from `course_enrollments` only.
**Failure scenario:** A student submits and is then unenrolled (or their enrollment is removed). Their submission stays "à corriger" forever. It inflates the pending counter, and the row's link opens a gradebook where the student does not appear. EVAL-03 ("link into the grading view") fails for that row, and the counters disagree with the gradebook.
**Fix:** Either restrict `scoped` to enrolled students:
```ts
.whereExists((q) =>
  q.from('course_enrollments')
    .join('assignments as a2', 'a2.course_id', 'course_enrollments.course_id')
    .whereColumn('a2.id', 'submissions.assignment_id')
    .whereColumn('course_enrollments.user_id', 'submissions.student_id'))
```
or explicitly accept the mismatch in CONTEXT and mark such rows "non inscrit" in the UI. Pick one and add a test.

**Note:** this is documented as a known D-07 limit in `03-RESEARCH.md:451` and `03-03-SUMMARY.md:55`. It is kept as a WARNING because the pending counter (D-01) is inflated by rows nobody can act on, and the decision record (CONTEXT) does not accept it.

### WR-05: Contact tests can send real e-mail when the dev `.env` has SMTP configured

**File:** `tests/functional/contact.spec.ts:27-120`
**Issue (conditional exposure):** Neither `.env` nor `.env.test` sets SMTP today, so nothing is sent now. But only the "notification" group swaps `MailService.transport`. The first group (guest submission, logged-in submission, and the 429 test that POSTs 6 times) uses whatever `fromEnv()` built at import. `.env.test` does not unset `SMTP_HOST`, and `MailService` reads the merged env. If a developer copies production-like SMTP settings into `.env` and the test DB has an active `AppSetting` with a `contactEmail` (for example a test DB that was seeded), each run sends real mail. When SMTP is unreachable, the tests also pick up network timeouts.
**Failure scenario:** `node ace test functional` on a machine with Infomaniak SMTP in `.env` sends about 7 messages to the real contact mailbox per run. In CI with no egress, tests slow down by 10 s or more each.
**Fix:** Stub the transport for the whole file (shared setup/teardown in both groups), or set `SMTP_HOST=` explicitly in `.env.test`.

## Info

### IN-01: Admins without a manager or teacher role get no Evaluations card

**File:** `inertia/pages/dashboard.tsx:125-162`
**Issue:** `canViewEvaluations` is true for admins (policy `before`), but the card is only rendered inside the manager and teacher blocks. A pure admin, the only role with the global view (D-03), has no dashboard entry point. The gate says "may open", the UI says "no".
**Fix:** Same as IN-04: render the card once from `canViewEvaluations`, independent of role.

### IN-02: Sorting by student puts NULL names in different places per engine

**File:** `app/controllers/evaluations_controller.ts:70`
**Issue:** `users.full_name` is nullable. PostgreSQL sorts NULLs last for asc, while MySQL and SQLite sort them first, so page boundaries differ between engines. The `submissions.id` tiebreak keeps it deterministic within one engine.
**Fix:** `orderByRaw('COALESCE(users.full_name, users.email) ' + direction)`, where `direction` is already an enum, or accept it.

### IN-03: The `MAIL_FROM_ADDRESS` fallback to `SMTP_USERNAME` is not validated as an address

**File:** `app/services/mail_service.ts:31`, `start/env.ts:97-101`
**Issue:** If `SMTP_USERNAME` is a login rather than an e-mail, every send fails. The failure is only logged as "notification failed", with nothing at boot.
**Fix:** `MAIL_FROM_ADDRESS: Env.schema.string.optional({ format: 'email' })`, and log once at boot when SMTP_HOST is set but no valid From resolves.

### IN-04: Manager and teacher roles together render the Evaluations card twice (pre-existing duplicate, wording now identical)

**File:** `inertia/pages/dashboard.tsx:183-199` and `:238-254` (at `99580c1`)
**Issue:** Both role blocks now carry the same card, with the same description "Travaux à corriger dans mes cours" and the same gate `canViewEvaluations`. A user holding both roles (allowed by RBAC) sees two identical cards side by side. Before this phase the two cards at least differed in wording.
**Failure scenario:** A co-instructor who is manager and teacher gets a duplicated tile. That is a visible defect on the main page and adds an extra tab stop for keyboard users.
**Fix:** Render the card once, outside the role blocks: `{canViewEvaluations && <EvaluationsCard />}`. This also fixes IN-01.

`inertia/pages/courses/trash.tsx` (focus-restore refactor) and `inertia/pages/admin/settings.tsx` (help text) were also checked: neither touches phase-3 logic, and no findings.

---

_Reviewed: 2026-11-28_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Resolution (2026-11-28)

### Fixed

- **CR-01** (`bbe5a1a`): new `ContactMessagePurgeService` deletes every contact message older than 12 months, guest or not. The cutoff uses the dialect's date format, as the image purge does. The existing nightly `trash:purge` runs it in its own try/catch, again like the image purge, so no new cron is needed. `--dry-run` counts the rows and deletes nothing. `docs/DEPLOYMENT_TROUBLESHOOTING.md` now lists the job and marks the cron as required. Tests: a 13-month-old row is deleted and an 11-month-old row is kept, the dry run deletes nothing, and the command runs the purge. Because the purge runs once a night, a message lives at most 12 months plus about one day.
- **WR-01** (`da9d3b5`): account deletion also deletes contact messages whose e-mail matches the account e-mail, case-insensitive. The address is read before anonymization. Export is still by `user_id` only. The privacy text now says: messages sent from the account are exported; on deletion, messages sent from the account or with its e-mail address are deleted. Tests added for both.
- **WR-02** (`e0b77a3`): the settings read and the configuration check still run in the request. `sendMail` and the `notified_at` update now run through `MailService.background()`, which is not awaited, catches its own errors and logs the row id only. `MailService.settle()` is the test seam. The short SMTP timeouts are unchanged. A test holds the send open and checks that the 302 comes back with `notified_at` still null, then that it is set once the send completes.
- **WR-03** (`924bb00`): `page` and the ids in every listing validator (`users`, `audit-logs`, `evaluations`) now require `withoutDecimals()` and have bounds: page ≤ 100 000, ids ≤ 2 147 483 647. Users `limit` also requires `withoutDecimals()`. Tests: decimal and huge values return a validation redirect, never a 500.
- **WR-05** (`1961cc4`): a shared `stubMail(group)` in `contact.spec.ts` sets the transport to null before every test in both groups. After each test it waits for pending sends, then restores both statics.

### Accepted (known limits, not fixed)

- **WR-04**: unenrolled students' submissions stay in the list and the counters even though the gradebook hides them. This is the D-07 limit already recorded in `03-RESEARCH.md` and `03-03-SUMMARY.md`. It is accepted until a per-submission grading page exists.
- **IN-01 / IN-04**: the Evaluations card is not shown to a pure admin, and appears twice for a manager who is also a teacher. Cosmetic dashboard issue, left for the visual refresh.
- **IN-02**: NULL student names sort in a different position on each database engine. The order stays deterministic on any one engine.
- **IN-03**: the `MAIL_FROM_ADDRESS` fallback is not validated as an e-mail address. A failed send is logged and the message is kept (`notified_at` stays null).
