---
phase: 03-complete-stubbed-features
plan: 04
subsystem: contact
tags: [contact-form, email, nodemailer, smtp]
requires:
  - 03-02 (ContactMessage, storeContact, contact.spec.ts)
provides:
  - MailService (nodemailer 10, static transport/from test seam, null when SMTP_HOST unset)
  - optional SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, MAIL_FROM_ADDRESS env vars
  - contact notification to AppSetting.contactEmail with Reply-To = visitor, notified_at on success
affects:
  - 03-05 (contact page wiring, GDPR export/delete)
tech-stack:
  added:
    - nodemailer ^10.2.1 (installed 10.6.1)
  patterns:
    - persist first, then best-effort inline send with short timeouts inside try/catch
    - static service members as a test seam (snapshot/restore in group.each setup/teardown)
key-files:
  created:
    - app/services/mail_service.ts
    - .planning/phases/03-complete-stubbed-features/03-04-SUMMARY.md
  modified:
    - package.json
    - bun.lock
    - start/env.ts
    - .env.example
    - app/controllers/pages_controller.ts
    - tests/functional/contact.spec.ts
    - inertia/pages/admin/settings.tsx
    - .planning/phases/03-complete-stubbed-features/03-HUMAN-UAT.md
decisions:
  - 'nodemailer 10 used directly behind MailService, not @adonisjs/mail (v10 needs AdonisJS 7, v9 pins nodemailer 6 with advisories)'
  - 'From = MAIL_FROM_ADDRESS, else SMTP_USERNAME (authenticated mailbox, SPF/DMARC safe); visitor only in Reply-To; text body only'
  - 'Timeouts: connection 10 s, greeting 10 s, socket 15 s; secure only on port 465 (587 = STARTTLS); no rejectUnauthorized override'
  - 'Missing transport, sender or recipient is a logged warning; send failure a logged error; both log the row id only and keep notified_at null'
metrics:
  duration: ~20min
  completed: 2026-11-26
  tasks: 2
  files: 9
---

# Phase 3 Plan 04: Contact notification e-mail Summary

Each stored contact message is now e-mailed via nodemailer 10.6.1 to `AppSetting.contactEmail`. From is the authenticated mailbox, Reply-To is the visitor. On success the row gets `notified_at`. Missing SMTP config and send failures never lose the row and never reach the visitor.

## Tasks

| Task | Name                                                            | Commit  |
| ---- | --------------------------------------------------------------- | ------- |
| 1    | Add nodemailer 10, MailService and optional SMTP env            | 0ac8f30 |
| 2    | Notify after persisting, record notified_at, never lose the row | 7bd7a3a |

## Supply-chain check (T-03-SC)

- `npm view nodemailer version` → `10.6.1`
- `npm view nodemailer@latest dist-tags` → `{ beta: '2.4.0-beta.0', latest: '10.6.1' }`
- `bun add nodemailer@^10.2.1` → `installed nodemailer@10.6.1`; package.json keeps `"nodemailer": "^10.2.1"`; bun.lock updated (+3 lines)
- `node_modules/nodemailer/package.json` scripts: no `preinstall`/`install`/`postinstall` (`prepare` only runs for git installs)
- Types ship in-package (`dist/esm/*.d.ts`, `SendMailOptions` exported); no `@types/nodemailer`, no `@adonisjs/mail`
- `bun audit`: no nodemailer lines. The total is `13 vulnerabilities (2 high, 8 moderate, 3 low)`, all from existing packages (@adonisjs/http-server, fast-uri, follow-redirects, glob, minimatch, serialize-javascript, vite, …).

## Verification

- `bun run typecheck`, `bun run lint`, `bun run check:debt`, `bun run build`: all exit 0
- contact.spec.ts: 13/13 (8 from 03-02 + 5 notification tests). RED was confirmed first: only "a stored message notifies the configured address" failed against the 03-02 controller.
- Full `node ace test unit functional` (Node v24.20.0, private DB `tmp/w304.sqlite3`, port 3604): 685/685 passed

## Deviations from Plan

**1. [Rule 3 - Blocking] Lint rule `@unicorn/no-await-expression-member`**

- **Found during:** Task 2
- **Issue:** `(await AppSetting.getActiveSettings())?.contactEmail` fails lint
- **Fix:** split into `const settings = await ...; const to = settings?.contactEmail`
- **Commit:** 7bd7a3a

**Environment (per the orchestrator's instructions, not plan defects):** tests ran on default Node v24 with `DB_FILENAME=./tmp/w304.sqlite3 PORT=3604 CONTENT_STORAGE_PATH=./tmp/storage-304` instead of the plan's Node 22 PATH and `test-03-04.sqlite3`/3434. The "WebSocket server error: Port 24678 is already in use" boot line comes from the user's dev server (Vite HMR) and does not affect the tests.

## Known Stubs

None.

## Threat Flags

None. The outbound SMTP surface is covered by T-03-14..T-03-18.

## Self-Check: PASSED

- app/services/mail_service.ts exists; commits 0ac8f30 and 7bd7a3a exist on the branch.
