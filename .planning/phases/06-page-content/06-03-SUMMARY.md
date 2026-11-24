---
phase: 06-page-content
plan: 03
subsystem: learner-render
tags: [video, csp, vimeo, css, learn]
requires: []
provides:
  - "videoEmbed / vimeoEmbedUrl in inertia/lib/safe_url.ts"
  - "CSP frame-src for player.vimeo.com"
  - ".ed-content stylesheet, --ed-* palette, callouts, .ed-video (S8)"
affects: [06-01 sanitizer VIDEO_SRC, editor surface styling, 06-13 a11y tests]
tech-stack:
  added: []
  patterns: ["CSS custom properties per callout kind (--ed-c, --ed-c-bg, --ed-c-title, --ed-c-icon)", ":where() for block margins so nested overrides win"]
key-files:
  created: [tests/functional/video_embed.spec.ts]
  modified: [inertia/lib/safe_url.ts, config/shield.ts, inertia/pages/courses/learn.tsx, inertia/css/app.css, tests/unit/safe_url.spec.ts]
decisions:
  - "Vimeo dnt=1 appended at render in learn.tsx, never stored"
  - ".ed-content rules live in @layer components: beat preflight, lose to utilities (S9 compact text-sm)"
  - "No CSS rule for [style*=text-align]: the stored inline style aligns; the sanitizer limits it to p/h2-h4"
metrics:
  duration: ~25min
  completed: 2026-11-24
---

# Phase 6 Plan 03: Video embeds and .ed-content stylesheet Summary

Vimeo/YouTube URLs now become exact-host player iframes on `/learn` (CSP `frame-src` widened to `player.vimeo.com` only), any other video URL becomes a safe « Ouvrir la vidéo » card, and page bodies render inside the hand-written S8 `.ed-content` stylesheet with the six-colour palette and four callouts in light and dark mode.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| T1 Video URL conversion, CSP, « Vidéo » on /learn | 13e830e | `vimeoEmbedUrl`, `videoEmbed`; `VideoContent` component in learn.tsx; raw `<video>` removed; unit + functional CSP header spec |
| T2 `.ed-content` stylesheet + learner page body | b31cbcc | `prose` replaced by `ed-content`; empty page message; palette/callout vars in `:root` and `.dark` |

## Verification

- `node ace test unit --files=tests/unit/safe_url.spec.ts`: 9 passed.
- `node ace test functional --files=tests/functional/video_embed.spec.ts`: 1 passed (private SQLite `tmp/w603.sqlite3`, port 3563).
- `bun run typecheck`, eslint on changed files, `bun run build`: clean. Built CSS contains `.ed-callout-tip` and the `:where` margin rules.
- Acceptance greps: `--ed-` 69, callout kinds 19, `prose` 0, `<video` 0.

## Deviations from Plan

**1. [Rule 3 - Blocking] Tests run on the default Node (v24), not the plan's Node 22 path**
- The shared `node_modules/better-sqlite3` is built for ABI 137 (Node 24); Node 22 cannot load it. Did not rebuild (shared with parallel agents). Also needed `HOST=localhost` since the worktree has no `.env`.

**2. Fallback card without a safe URL** shows the text only (no button), per `isSafeLink` gate (T-06-12).

**3. Code-highlight token colours (S8 « Code highlighting ») not added**: not in this plan's task list; class names depend on the highlighter chosen by another plan.

## Known Stubs

None.

## Threat Flags

None. T-06-10/11/12 mitigations applied: exact host sets, CSP two hosts plus header test, nocookie + `dnt=1` + `referrerPolicy`, `isSafeLink` + `rel="noopener noreferrer"`.

## Self-Check: PASSED
- FOUND: inertia/lib/safe_url.ts, tests/functional/video_embed.spec.ts, inertia/css/app.css
- FOUND commits: 13e830e, b31cbcc
