---
status: partial
phase: 03-complete-stubbed-features
source: [03-02-SUMMARY.md]
started: 2026-11-26T18:40:00Z
updated: 2026-11-26T18:40:00Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Per-IP limits behind the Infomaniak proxy

expected: Per-IP limits behind the Infomaniak proxy: in production run `SELECT DISTINCT ip_address FROM audit_logs WHERE action LIKE 'user.login%'`. If all rows show one private IP, the login, register and contact limits are site-wide; open a follow-up to set `trustProxy` to the ingress CIDR.
result: [pending]

## Summary

total: 1
passed: 0
issues: 0
pending: 1
skipped: 0
blocked: 0

## Gaps
