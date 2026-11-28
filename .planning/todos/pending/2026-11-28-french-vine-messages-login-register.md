---
created: 2026-11-28T18:00:00.000Z
title: Show French VineJS field errors on login and register
area: auth
files:
  - app/validators/auth_validator.ts
  - app/controllers/auth_controller.ts
  - inertia/pages/auth/login.tsx
  - inertia/pages/auth/register.tsx
---

## Problem

Submitting the login or register form with empty or invalid fields (server-side validation, e.g. with `noValidate`) shows VineJS default messages in English (« The email field must be defined ») inside an otherwise French UI. Seen in the Phase 3.2 login-errors screenshots; D-11 and `03.2-RESEARCH.md` open question 7 keep it out of Phase 3.2 (server messages, not visual).

## Solution

Give `loginValidator` and `registerValidator` a French `SimpleMessagesProvider` (same pattern as `app/validators/page_content.ts`), or set a global French messages provider for VineJS if more validators need it. Cover `required`, `email`, `minLength`, `confirmed` and the unique-email rule; add a functional test asserting a French message on an empty login submit.
