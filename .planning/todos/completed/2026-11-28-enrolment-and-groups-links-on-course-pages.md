---
created: 2026-11-28T12:00:00.000Z
title: Links to enrolment methods and groups on the course edit page and course page
area: courses
files:
  - inertia/pages/courses/edit.tsx
  - inertia/pages/courses/show.tsx
---

## Problem

A teacher or a course manager has no link to `/courses/:id/enrollment-methods` and `/courses/:id/groups` except the participants tab button added on 2026-11-28 (c132135). The admin path (`/admin/courses` → row menu « Paramètres » → links) is three clicks and out of reach for teachers. Owner rule: minimise clicks.

## Solution

Owner asked on 2026-11-28 to add both links, **after the Phase 3.1 owner validation**:
- `/courses/:id/edit` (« Modifier le cours »): a card « Inscriptions et groupes » with two buttons, « Méthodes d'inscription » and « Groupes ».
- `/courses/:id` (course page): the same two links in the owner area next to « Modifier ».

Show them only when the user may manage the course (`CoursePolicy.manage`; `permissions.canManage` is already sent to `courses/show`; check what `courses/edit` receives). Pattern: `Button asChild variant="outline" className="font-normal"` wrapping `Link`, as in the participants tab. Add a functional assertion that the edit page sends the manage flag (student or edit-only teacher: false).

Related, not requested yet: the participants tab still shows the placeholder « La liste des participants sera affichée ici ».
