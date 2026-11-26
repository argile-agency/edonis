---
phase: 03-complete-stubbed-features
plan: 05
subsystem: contact, account (GDPR)
tags: [contact, gdpr, privacy, honeypot]
requires: [03-01, 03-02]
provides:
  - contact page posting to POST /contact with honeypot
  - contactMessages in the GDPR export, contact rows deleted with the account
  - 12-month retention statement on the privacy page
affects: [03-06]
tech-stack:
  added: []
  patterns: [typed shared props via ComponentProps<typeof AppLayout>]
key-files:
  created:
    - tests/functional/account_gdpr.spec.ts
  modified:
    - inertia/pages/pages/contact.tsx
    - app/controllers/account_controller.ts
    - inertia/pages/pages/privacy.tsx
decisions:
  - Contact messages kept 12 months (stated on the privacy page); no purge job yet, follow-up
  - Contact page shows only appSettings.contactEmail; invented e-mail, phone, address and opening hours removed
  - ContactMessage imported statically in account_controller (lint-clean, plan allowed either)
metrics:
  duration: ~15min
  completed: 2026-11-26
---

# Phase 3 Plan 05: Contact page wiring and contact-message GDPR Summary

The contact form now posts to `POST /contact` (honeypot `website`, reset on success, server field errors under the fields). The GDPR export includes the user's contact messages. Account deletion removes them. The privacy page states a 12-month retention.

## Tasks

| Task | Commit | Files |
|------|--------|-------|
| 1. Contact page posts to the backend | c6f906b | inertia/pages/pages/contact.tsx |
| 2. GDPR export/deletion + retention + tests | 2f0f751 | app/controllers/account_controller.ts, inertia/pages/pages/privacy.tsx, tests/functional/account_gdpr.spec.ts |

## What changed

- `contact.tsx` now calls `post('/contact', { preserveScroll, onSuccess: reset })`. The `console.log` that printed form contents and the TODO are gone. The honeypot field sits off-screen with a label, `tabIndex={-1}` and `autoComplete="off"`, and has no `aria-hidden`. The visible inputs carry the same `minLength`/`maxLength` limits as `contactValidator`. The props are typed through `ComponentProps<typeof AppLayout>` with no `any`. `FlashMessages` is not mounted again, because AppLayout's header already mounts it.
- The page shows one e-mail card with a `mailto:` link to `appSettings.contactEmail`, and no card at all when that setting is empty or blank. The invented contact details are removed: `contact@edonis.example.com`, `+33 1 23 45 67 89` and `Paris, France`.
- `exportData` now has a `contactMessages` entry: the user's own messages (`user_id`), newest first. The Submission query (`student_id`, CR-04 fixed in 635d8ff) is unchanged and now has a regression test.
- `deleteAccount` runs `ContactMessage.query().where('user_id', user.id).delete()` before the anonymization save. The user row is never deleted, so the FK `SET NULL` never fires. Guest messages are not touched. The audit metadata is unchanged.
- `privacy.tsx` has a new "Messages de contact" subsection under "Informations que nous collectons": 12 mois, included in the export, deleted with the account.

## Tests

- `tests/functional/account_gdpr.spec.ts`, 3 tests. All 3 failed first (RED), then passed after the change:
  - the export contains the user's own submission and contact message, and the guest message is absent
  - a user with no data gets empty arrays, not a 500
  - deletion removes the user's messages and keeps the guest message
- Full `node ace test unit functional`: 683 passed.
- typecheck, lint and check:debt all exit 0. Every grep gate in the plan passes.

## Deviations from Plan

**1. [Rule 2 - Phase goal] Removed the invented "Heures d'ouverture" card** (`contact.tsx`, c6f906b). It showed made-up opening hours, the same kind of unbacked promise as the fake phone and address. The plan says the page shows the contact e-mail "and nothing else".

**2. [a11y] The e-mail card heading is `h2` instead of `h3`.** It now sits directly under the page `h1`, so `h2` keeps the heading order valid.

The test-environment overrides from the orchestrator replaced the plan's `<test_isolation>`: default Node v24, `tmp/w305.sqlite3`, port 3605.

## Follow-ups

- There is no purge job for contact messages older than 12 months yet.
- Messages sent as a guest cannot be tied to an account, so they are not exported or deleted with one.
- The axe check of `/contact` is scheduled for 03-06.

## Known Stubs

None.

## Self-Check: PASSED

- All four key files exist. Commits c6f906b and 2f0f751 are in `git log`.
