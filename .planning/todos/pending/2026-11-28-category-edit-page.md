---
created: 2026-11-28T14:00:00.000Z
title: Build the missing category edit page
area: admin
files:
  - app/controllers/categories_controller.ts
  - inertia/pages/admin/categories/index.tsx
  - inertia/pages/admin/categories/create.tsx
  - tests/unit/inertia_pages.spec.ts
---

## Problem

`/admin/categories` links « Modifier » to `/admin/categories/:id/edit`; the route and `CategoriesController.edit` exist and render `admin/categories/edit`, but that page file was never built (since 2025-11-16), so the admin lands on an error. Found in Phase 3.1; listed as KNOWN_MISSING in `tests/unit/inertia_pages.spec.ts`.

## Solution

Build `inertia/pages/admin/categories/edit.tsx` (reuse `create.tsx` in edit mode: name, slug, parent excluding itself and its subtree, order), wire it to the existing `update` route, empty KNOWN_MISSING, add a browser or functional check that the page renders.
