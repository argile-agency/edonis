---
created: 2026-11-28T18:00:00.000Z
title: Add a pre-paint theme script to stop the light flash for dark users
area: ui
files:
  - resources/views/inertia_layout.edge
  - inertia/components/theme-provider.tsx
---

## Problem

Users who chose « Sombre » (or follow a dark OS with « Système ») see a light page for a moment on every full load: the `dark` class is only set on `<html>` after React hydrates and reads `localStorage['edonis-ui-theme']`. Pre-existing, raised as Q3 in `03.2-UI-SPEC.md` « Questions for the owner »; owner answer: later, not in Phase 3.2.

## Solution

Add a small inline `<script>` in the `<head>` of `resources/views/inertia_layout.edge`, before the stylesheet, that reads `localStorage['edonis-ui-theme']` (fallback `prefers-color-scheme`) and sets `document.documentElement.classList` to `dark` before first paint. Give it the Shield CSP nonce (`nonce="{{ cspNonce }}"`) so the CSP keeps blocking other inline scripts. Keep the theme provider as the source of truth after hydration; add a browser check that a dark user has `html.dark` at `DOMContentLoaded`.
