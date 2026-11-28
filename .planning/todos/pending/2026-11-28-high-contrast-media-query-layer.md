---
created: 2026-11-28T18:00:00.000Z
title: Check whether the high-contrast token overrides ever apply
area: ui
files:
  - inertia/css/app.css
---

## Problem

`inertia/css/app.css` redefines `--border` and `--ring` in `@media (prefers-contrast: high)` for `:root` and `.dark`, but that block sits inside `@layer base`, while the `:root` / `.dark` token definitions are unlayered. Unlayered declarations beat layered ones whatever the specificity, so the high-contrast values probably never apply. This is reasoning from the cascade rules only (`03.2-RESEARCH.md` open question 9), not verified in a browser. Not done in Phase 3.2.

## Solution

Verify first: in Playwright, `page.emulateMedia({ contrast: 'more' })` (Chromium supports `forcedColors`/`contrast` emulation) and read `getComputedStyle(document.documentElement).getPropertyValue('--border')`. If it still shows the normal value, move the `@media (prefers-contrast: high)` block out of `@layer base` (next to the unlayered tokens). That changes rendering for high-contrast users only; check the borders and focus rings in light and dark.
