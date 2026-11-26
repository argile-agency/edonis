---
status: partial
phase: 03-complete-stubbed-features
source: [03-02-SUMMARY.md]
started: 2026-11-26T18:40:00Z
updated: 2026-11-26T19:03:00Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Per-IP limits behind the Infomaniak proxy

expected: Per-IP limits behind the Infomaniak proxy: in production run `SELECT DISTINCT ip_address FROM audit_logs WHERE action LIKE 'user.login%'`. If all rows show one private IP, the login, register and contact limits are site-wide; open a follow-up to set `trustProxy` to the ingress CIDR.
result: [pending]

### 2. Production e-mail (03-04)

expected: Production e-mail: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM_ADDRESS` on Infomaniak and check the contact e-mail in `/admin/settings`, tab « Contact et support » (seeded `contact@edonis.org`; it receives the notifications); check the Node version there is >= 20; submit the contact form and confirm the message arrives with the visitor in Reply-To and `notified_at` set on the row.
result: [pending]

### 3. Browser accessibility suite (03-06)

expected: Browser accessibility suite: `node ace test browser tests/browser/accessibility.spec.ts` on a seeded DB, including the new `evaluations page` and `contact page` cases, reports no critical or serious axe violations (port 3333 must be free).
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps
