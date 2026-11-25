---
phase: 06-page-content
plan: 16
subsystem: page-content
tags: [highlight.js, lowlight, tiptap, code-blocks, render-pass]
requires: [06-01, 06-04, 06-08, 06-13]
provides:
  - "highlightCodeBlocks(html) render-only pass registered in renderPasses"
  - "Editor CodeBlockLowlight with the 06-08 language NodeView"
  - "hljs token CSS on the ed-* palette (light and dark)"
affects: [app/helpers/rich_html.ts, inertia/components/editor/extensions/index.ts]
tech-stack:
  added: []
  patterns: ["render-only HTML pass after sanitizing", "editor decorations never serialized"]
key-files:
  created: [app/helpers/code_highlight.ts, tests/unit/code_highlight.spec.ts]
  modified: [app/helpers/rich_html.ts, inertia/components/editor/extensions/index.ts, inertia/css/app.css, docs/PAGE_CONTENT.md]
decisions:
  - "Editor lowlight instance overrides highlightAuto with an empty root: « Texte brut » (no language) stays uncoloured in the editor, matching the learner render (CodeBlockLowlight otherwise auto-detects)"
  - "hljs classes stay out of the stored allow-list; pasted hljs spans are unwrapped on save (UI-SPEC S8 said they would join the allow-list; render-only makes that unnecessary)"
metrics:
  duration: ~45min
  completed: 2026-11-25
  tasks: 2
  files: 6
requirements: [PAGE-08]
---

# Phase 06 Plan 16: Code syntax highlighting Summary

Server-side highlight.js pass colours `language-*` code blocks at render only (stored HTML unchanged, no client script for learners), the editor colours the same blocks through CodeBlockLowlight decorations, and token colours reuse the `--ed-*` palette.

## Tasks

| Task | Name | Commit |
|------|------|--------|
| 1 | Server-side highlight render pass | 4ad4c53 |
| 2 | Editor colouring and token CSS | 794b687 |

## What was built

- `app/helpers/code_highlight.ts`: `highlight.js/lib/core` with 15 grammars (`html` alias on xml). `highlightCodeBlocks` matches only text-only blocks `<pre tabindex="0"><code class="language-x">[^<]*</code></pre>`, decodes the 5 entities, re-highlights with `ignoreIllegals: true` (highlight.js escapes its output). Plaintext, no class, unknown language and blocks with markup are left as they are.
- `rich_html.ts`: `renderPasses = [highlightCodeBlocks]`. No hljs class in the allow-list.
- Editor: `CodeBlockLowlight` replaces `CodeBlock`, with the same NodeView, the same `Mod-Alt-c` removal and the same `language-` prefix. The stored HTML is unchanged, and the 06-13 round-trip specs still pass.
- `app.css`: keyword/tag/built_in → emphasis; string/attribute → success; number/literal → warning; title/function/attr/name → info; comment → subtle italic.
- `docs/PAGE_CONTENT.md`: the Code blocks bullet explains the colouring.

## Verification

- Unit + functional: 645/645 (baseline 641 + 4 new) on a private DB.
- Browser: page_content, page_content_a11y, page_editor: 19/19 (axe passes on the demo page with coloured code).
- lint, build pass; root typecheck passes; `inertia/tsconfig.json` errors are pre-existing and none are in the editor files.

## Deviations from Plan

**1. [Rule 1 - Bug] « Texte brut » would have been auto-coloured in the editor**
- **Found during:** Task 2
- **Issue:** CodeBlockLowlight calls `lowlight.highlightAuto` when a block has no registered language, so plain-text blocks would get colours in the editor but not for learners.
- **Fix:** the lowlight instance passed to the extension overrides `highlightAuto` to return an empty root.
- **Files:** inertia/components/editor/extensions/index.ts. **Commit:** 794b687

## Notes

- The first unit+functional run used the shared default DB and showed 5 audit-count / learn_sanitize failures caused by contamination. Reruns on the private DB passed. One private-DB run hung partway through and then passed on the next try.
- A stale `node ace test unit functional` process (PID 88558/88576, started 21:40, port 3587) from an earlier session is still running; I left it alone.

## Self-Check: PASSED
- app/helpers/code_highlight.ts, tests/unit/code_highlight.spec.ts exist; commits 4ad4c53, 794b687 in git log.
