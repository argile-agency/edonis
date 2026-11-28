---
created: 2026-11-28T14:00:00.000Z
title: Show the real participants list in the course page Participants tab
area: courses
files:
  - inertia/pages/courses/show.tsx
  - app/controllers/courses_controller.ts
  - inertia/pages/admin/courses/participants.tsx
---

## Problem

The Participants tab of `/courses/:id` still shows the placeholder « La liste des participants sera affichée ici » (since commit 12d31b8) — a UI promise with no backend, against the Phase 3 goal. Found by the Phase 3 verification (2026-11-28).

## Solution

Show the enrolled participants (name, role in course, enrolment date, status) to users who may manage the course, reusing the admin participants page data/markup; decide what students see (count only, or classmates per a course setting). Keep the enrolment-methods and groups buttons added on 2026-11-28.
