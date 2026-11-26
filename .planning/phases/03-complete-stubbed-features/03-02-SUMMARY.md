---
phase: 03-complete-stubbed-features
plan: 02
subsystem: contact
tags: [contact-form, rate-limiting, honeypot, csrf, gdpr]
requires: []
provides:
  - contact_messages table and ContactMessage model
  - contactValidator (with honeypot field `website`)
  - POST /contact (contact.store) behind contactThrottle
affects:
  - 03-04 (e-mail notification after the create, sets notified_at)
  - 03-05 (contact page wiring, GDPR export/delete, 12-month retention text)
tech-stack:
  added: []
  patterns:
    - persist-first public form with honeypot and per-IP limiter
key-files:
  created:
    - database/migrations/1795717984831_create_contact_messages_table.ts
    - app/models/contact_message.ts
    - app/validators/contact.ts
    - tests/functional/contact.spec.ts
    - .planning/phases/03-complete-stubbed-features/03-HUMAN-UAT.md
    - .planning/phases/03-complete-stubbed-features/deferred-items.md
  modified:
    - app/controllers/pages_controller.ts
    - start/limiter.ts
    - start/routes.ts
    - tests/functional/route_guard.spec.ts
decisions:
  - 'A1: no tenant_id on contact_messages (no table has one, nothing resolves a tenant)'
  - 'A6: contactThrottle = 5 POSTs / 10 min per IP, then 15 min block; invalid and honeypot posts count'
  - 'Honeypot field `website` read from the validated payload; filled honeypot gets the normal success flash and stores nothing'
  - 'OQ2: no trustProxy change; proxy-IP risk recorded in 03-HUMAN-UAT.md'
metrics:
  duration: ~25min
  completed: 2026-11-26
  tasks: 2
  files: 10
---

# Phase 3 Plan 2: Contact form backend Summary

Public `POST /contact` that validates with VineJS (CR/LF rejected in name and subject), stores each valid submission in `contact_messages` (with `user_id` when signed in and the request IP), drops honeypot posts silently and throttles 5 POSTs per 10 minutes per IP.

## Tasks

| Task | Name                                                                       | Commit  |
| ---- | -------------------------------------------------------------------------- | ------- |
| 1    | contact_messages migration, ContactMessage model, contactValidator         | 11ae638 |
| 2    | POST /contact with contactThrottle, persist-first controller, contact.spec | 794b471 |

Migration file: `database/migrations/1795717984831_create_contact_messages_table.ts` (readable name, per the refreshed plan on main).

## Verification

- `bun run typecheck`, `bun run lint`, `bun run check:debt`: exit 0
- Migration runs up and rolls back on SQLite
- `contact.spec.ts`: 8 tests (guest store, signed-in user_id, no CSRF token, invalid e-mail, empty message, CR/LF subject, honeypot, 429 on the 6th POST)
- Full `node ace test unit functional` on SQLite: 677 passed

## Deviations from Plan

**1. [Rule 3 - Blocking] Rebased onto main before Task 2.** The worktree started from c77be58, 6 commits behind main; main holds the refreshed 03 plans and `tests/functional/route_guard.spec.ts`. Rebased the Task 1 commit and, per the refreshed plan, renamed the migration from `*_create_create_contact_messages_table.ts` to `*_create_contact_messages_table.ts`.

**2. [Rule 3 - Blocking] Added `POST /contact` to the PUBLIC list in `tests/functional/route_guard.spec.ts`.** Not in `files_modified`; without it the route-table guard fails.

**3. [Rule 1 - Plan assumption wrong] 429 test asserts status and `retry-after: 900`, not the Inertia page.** The limiter's `E_TOO_MANY_REQUESTS` is self-handling, so the handler's `429` status page never renders (plain-text body even with `X-Inertia`). This affects every throttle and is logged in `deferred-items.md` rather than fixed here.

**4. Environment.** Tests ran on the default Node (v24) with `DB_FILENAME=./tmp/w302.sqlite3 PORT=3602`, per the orchestrator, instead of the plan's Node 22 / port 3432.

## Threat Flags

None beyond the plan's threat model (T-03-05..09).

## Known Stubs

None. The e-mail notification (03-04) and page wiring/GDPR (03-05) are separate plans.

## Self-Check: PASSED

- Files exist: migration, model, validator, contact.spec.ts, 03-HUMAN-UAT.md
- Commits exist: 11ae638, 794b471
