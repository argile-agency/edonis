# Deferred items, Phase 3.1

- **Enrolment methods and groups pages return 500 (found in 03.1-01, pre-existing at base `8ec5454`).** `app/controllers/courses_controller.ts` renders `courses/enrollment-methods` (line 348) and `courses/groups` (line 463), but the pages live at `inertia/pages/courses/enrollment/methods.tsx` and `groups.tsx`, so Inertia SSR cannot resolve the component (`Cannot read properties of undefined (reading 'default')`). No browser spec visits `/courses/:id/enrollment-methods` or `/courses/:id/groups`. The merge plans that touch methods/groups have no rendered « before » to compare against until the render names are fixed.

- 2026-11-28: enrolment methods and groups 500 fixed (render paths) in the commit after 685a395; guarded by tests/unit/inertia_pages.spec.ts. Still open: `admin/categories/edit` page was never built (linked from the categories list, 500 since 2025-11-16) — listed as KNOWN_MISSING in that spec.

- 2026-11-28 (03.1-09): shared `AlertDescription` (`inertia/components/ui/alert.tsx:89`) carries `opacity-90`; on `variant="success"` in light theme the text measures 3.95:1 (axe color-contrast, serious). The showcase alert passes `className="opacity-100"`; product call sites of success alerts keep the defect. Also pending for the owner: delete the `inertia/pages/showcase.tsx` `label-has-associated-control` override in `eslint.config.js` (hook-protected file, lint is green with or without it).

## 03.1-10: contrast fixes and « Refonte visuelle » list (D-14, D-15)

Ratios measured by axe on /showcase (before) and computed from the final colours (after). Dark-theme classes use `[.dark_&]:` (bound to the `.dark` class like `learn.tsx`), not `dark:` (media query in this Tailwind v4 setup). The product-use test is the plan's literal grep, so a generic word counts as « used ».

- contrast-fix: inertia/components/ui/badge.tsx accent text-accent-foreground (white) → text-foreground, dark text-[hsl(var(--background))]; 3.02 → 5.18:1 light, 3.52 → 4.98:1 dark
- contrast-fix: inertia/components/ui/badge.tsx soft-warning text-warning → text-amber-800, dark keeps --warning; 1.91 → 6.49:1 light (dark 7.30:1 unchanged)
- contrast-fix: inertia/components/ui/badge.tsx soft-destructive dark text --destructive → red-400; 3.16 → 5.63:1 dark (light 4.54:1 unchanged)
- contrast-fix: inertia/components/ui/badge.tsx soft-info text-info → text-blue-700, dark blue-300; 3.55 → 5.98:1 light, 4.42 → 8.58:1 dark
- contrast-fix: inertia/components/ui/badge.tsx soft-accent text-accent → text-orange-700, dark orange-300; 2.68 → 4.64:1 light, 4.42 → 9.14:1 dark
- contrast-fix: inertia/components/ui/button.tsx accent text-accent-foreground (white) → text-foreground, dark text-[hsl(var(--background))]; 3.02 → 5.18:1 light, 3.52 → 4.98:1 dark
- contrast-fix: inertia/components/ui/button.tsx soft-warning text-warning → text-amber-800, dark keeps --warning; 1.91 → 6.49:1 light (dark 7.30:1 unchanged)
- contrast-fix: inertia/components/ui/button.tsx soft-destructive dark text --destructive → red-400; 3.16 → 5.63:1 dark (light 4.54:1 unchanged)
- contrast-fix: inertia/components/ui/button.tsx soft-info text-info → text-blue-700, dark blue-300; 3.55 → 5.98:1 light, 4.42 → 8.58:1 dark
- refonte: inertia/components/ui/badge.tsx info color-contrast, white on --info 4.06:1 light, 3.52:1 dark; grep hit only `TabsTrigger value="info"` in courses/show.tsx (a false positive, kept as « used » per the rule); not on the showcase
- refonte: inertia/components/ui/button.tsx info color-contrast, white on --info 4.06:1 light, 3.52:1 dark; same grep false positive; not on the showcase
- refonte: inertia/components/ui/badge.tsx admin color-contrast, text-destructive on destructive/10 3.16:1 dark; 'admin' appears in dashboard, home, courses/index, users/index, layout/app-header; not on the showcase
- refonte: inertia/components/ui/badge.tsx manager color-contrast, text-info on info/10 3.55:1 light, 4.42:1 dark; 'manager' appears in dashboard, home, admin/courses/participants, courses/index, users/index; not on the showcase
- refonte: inertia/components/ui/avatar.tsx status aria-prohibited-attr (serious), `aria-label="Status: …"` (English) on a role-less span; not a colour issue, so outside the contrast-fix rule; no Avatar `status` call site in the product ('online'/'offline' grep hits are window events in connectivity-indicator); not on the showcase
- refonte: inertia/components/ui/alert.tsx info color-contrast, text-info on info/10 3.55:1 light (description 3.11:1 with opacity-90), 4.42:1 dark; 'info' counts as used; not on the showcase
- refonte: inertia/components/ui/alert.tsx warning color-contrast, text-warning on warning/10 1.91:1 light (description 1.80:1); 'warning' used (courses/index, courses/show); not on the showcase
- refonte: inertia/components/ui/alert.tsx destructive color-contrast, text-destructive on destructive/10 3.16:1 dark (description 2.80:1), light description 4.00:1 with opacity-90; used in enrollments/show, account/index; not on the showcase
- refonte: inertia/components/ui/input.tsx error color-contrast, text-destructive 3.42:1 dark on the field value and the error message; the same text-destructive error colour is used by 23 product pages (login, register, settings, …); not on the showcase
- 03.1-10 (not colour): `Alert dismissible` close button has the English `aria-label="Dismiss alert"` and Avatar `status` says « Status: … »; French copy is for the « Refonte visuelle » (ui files change only for contrast fixes here).

## 03.1-11: phase gate findings

- refonte: inertia/css/app.css has no `@custom-variant dark`, so Tailwind v4 `dark:` utilities follow the OS colour scheme (`prefers-color-scheme`), not the site theme picker (`.dark` class on `<html>`). Grep on 2026-11-28 counts 42 `dark:` utilities in 9 files (dashboard 16, approval-queue 6, courses/edit 4, theme-toggle 4, login 3, register 3, two-factor/challenge 3, ui/action-card 2, users/show 1). Choosing « Sombre » on a light OS (or « Clair » on a dark OS) leaves them in the wrong theme. Candidate fix for the « Refonte visuelle » phase (it changes rendering, so not in 3.1): `@custom-variant dark (&:where(.dark, .dark *));` in app.css, then the `[.dark_&]:` workarounds in badge/button/learn can go back to `dark:`.
