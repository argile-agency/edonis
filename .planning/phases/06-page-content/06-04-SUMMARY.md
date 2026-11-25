---
phase: 06-page-content
plan: 04
subsystem: dependencies
tags: [deps, tiptap, sharp, highlight]
requires: []
provides: [tiptap-3.35, sharp-0.35.5, lowlight-3.3.0, highlight.js-11.12.0]
affects: [06-05, 06-07, 06-08, 06-16]
key-files:
  modified: [package.json, bun.lock]
completed: 2026-11-25
---

# Phase 6 Plan 04: Dependencies Summary

Pinned Tiptap 3.35.0, lowlight 3.3.0, highlight.js 11.12.0 and sharp 0.35.5 after the owner check.

## Task 1 — human check (checkpoint)
- Orchestrator verified on the npm registry (2026-11-24): all 14 packages exist at the pinned versions, repositories are the official ones (ueberdosis/tiptap, wooorm/lowlight, highlightjs/highlight.js, lovell/sharp); 3.35.0 is the Tiptap `latest` tag; sharp 0.35.5 has no `install`/`postinstall` script.
- Owner answer (2026-11-25, verbatim): « continue. i do not see where I have to confirm » — taken as approval after the package list was presented.

## Task 2 — install
- `bun add --exact` of: @tiptap/react, core, pm, starter-kit, extension-heading, extension-code-block, extension-table, extension-text-align, extension-image, extension-code-block-lowlight, extensions (all 3.35.0); lowlight 3.3.0; highlight.js 11.12.0; sharp 0.35.5. 63 packages installed.
- None of the « Do NOT install » packages present (grep count 0).
- sharp smoke test (PNG → WebP): prints `webp`.
- `bun run typecheck` and `bun run build`: exit 0.
- Commit: `build(deps): add tiptap 3.35, lowlight, highlight.js and sharp for page content`.

## Deviations
- **package-lock.json is git-ignored** (`.gitignore:3`), so there is no npm lockfile to commit. `npm i --package-lock-only` was run and the local lockfile lists `node_modules/@img/sharp-linux-x64` and `@img/sharp-libvips-linux-x64`, but it does not ship. Infomaniak's `npm i` resolves from `package.json`; exact pins fix the versions and sharp's platform-specific optional dependencies resolve on the pod.
- Run inline by the orchestrator on main (only package.json/bun.lock touched), not in a worktree.

## Post-deploy (owner)
- After the next deploy: upload a JPG (once 06-05 ships) and check a WebP is served; check the build log lists `@img/sharp-linux-x64`. If the pod's glibc is older than 2.28 the native binary fails to load: fallback `@img/sharp-wasm32` (research Pitfall 6).

## Self-Check: PASSED
