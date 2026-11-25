---
phase: 06-page-content
plan: 07
subsystem: page-content / editor
tags: [tiptap, editor, a11y, toolbar, source-mode]
requires:
  - 06-01 (S8 contract, VIDEO_SRC, sanitizeRich)
  - 06-03 (.ed-content CSS, safe_url isSafeLink)
  - 06-04 (Tiptap 3.35 deps)
provides:
  - inertia/components/editor/rich-editor.tsx (default RichEditor, RichEditorHandle, EditorDialog)
  - inertia/components/editor/extensions/index.ts (buildExtensions(variant, placeholder))
  - inertia/components/editor/toolbar.tsx (S5 toolbar)
  - inertia/components/editor/source-mode.tsx (S6 textarea, prettyHtml/compactHtml)
  - inertia/components/editor/editor-skeleton.tsx (Suspense/SSR fallback)
affects:
  - 06-08 (dialogs, leave guard), 06-11 (page form), 06-12 (in-place editor), 06-13 (browser tests), 06-14 (description field), 06-16 (code highlighting)
tech-stack:
  added: []
  patterns:
    - StarterKit.extend({ addExtensions }) patches built children (link, orderedList, paragraph) without importing transitive packages
    - only(parentAttrs, keep) helper drops non-contract attributes from parse and render
    - roving tabindex driven by data-tb attributes + disabled filtering
key-files:
  created:
    - inertia/components/editor/extensions/index.ts
    - inertia/components/editor/extensions/palette.ts
    - inertia/components/editor/extensions/callout.ts
    - inertia/components/editor/extensions/video.ts
    - inertia/components/editor/extensions/video-view.tsx
    - inertia/components/editor/rich-editor.tsx
    - inertia/components/editor/source-mode.tsx
    - inertia/components/editor/editor-skeleton.tsx
    - inertia/components/editor/toolbar.tsx
  modified:
    - inertia/css/app.css
decisions:
  - Link keeps only href; orderedList start/type, cell align/colwidth and image title are neither parsed nor rendered, so pasted markup never triggers a cleaning report
  - TextAlign alignments are center/right only; Ctrl+Maj+L is remapped to unsetTextAlign (« À gauche »)
  - Paragraph Mod-Alt-0, heading and code block Ctrl+Alt shortcuts removed (AltGr on AZERTY)
  - Source mode keeps EditorContent mounted (hidden) so history and selection survive the toggle
  - Pretty-print splits top-level blocks only (template element), not nested p in cells/callouts
  - The surface semantics (id, role=textbox, aria-*) sit on the ProseMirror element itself, so .ed-content child selectors and axe both see the real surface
metrics:
  duration: ~1h
  completed: 2026-11-25
---

# Phase 06 Plan 07: Rich editor (extensions, toolbar, source mode) Summary

A client-only Tiptap 3 editor whose schema can only emit the S8 stored-HTML contract, with the S5 toolbar (roving tabindex, dropdowns, Alt+F10/Esc), the S6 source mode and an SSR skeleton. The 06-01 fixture, plus a deliberately dirty paste sample, goes through the editor and comes out with `sanitizeRich(…, 'save').removed === []` for both the page and description profiles.

## API for downstream plans (06-08 / 06-11 / 06-12 / 06-14)

```tsx
const RichEditor = lazy(() => import('~/components/editor/rich-editor'))
<Suspense fallback={<EditorSkeleton variant="full" />}>
  <RichEditor ref={handleRef} id="page-body" initialHtml={html} variant="full"
    ariaLabel="Contenu de la page" placeholder="Commencez à rédiger la page…"
    courseId={course.id} imageMaxMb={cap} onDirtyChange={setDirty} onSaveShortcut={save} />
</Suspense>
```

Props (`RichEditorProps`): `id` (goes on the surface; `{id}-help` and `{id}-source` are derived), `initialHtml`, `variant: 'full' | 'description'`, `ariaLabel`, `placeholder`, `courseId?`, `imageMaxMb?` (accepted but unused until the 06-08 dialogs), `onDirtyChange?(dirty)`, `onSaveShortcut?()`, `minHeightClass?` (default `min-h-[320px]` for full, `min-h-[120px]` for description).

`RichEditorHandle`:
- `getHTML()` returns the editor HTML in visual mode, and the raw textarea value in source mode (S6).
- `setHTML(html, { clearHistory? })` replaces the content. In source mode the textarea shows `html` pretty-printed. `clearHistory: true` resets undo through a fresh `EditorState`.
- `markSaved()` makes the current content the clean baseline (dirty becomes false).
- `focus()` focuses the surface, or the textarea in source mode.
- `isSourceMode()`.

Dirty means the current HTML differs from the baseline. The baseline is the HTML the schema produced on load, so a schema-normalised legacy page does not start dirty. Callers save, call `setHTML(cleaned)` if the server cleaned anything, then call `markSaved()`.

**State left for 06-08 inside `rich-editor.tsx`:** `dialog: 'link' | 'image' | 'video' | null` with `setDialog`, and `pendingImageFile` with `setPendingImageFile`. The toolbar buttons Lien/Image/Vidéo set them, and so do Ctrl/Cmd+K and pasting or dropping an image file (full variant). Nothing reads them yet: 06-08 mounts the dialogs next to `<Toolbar>` and resets `dialog` to `null` on close.

Extension commands: `setEdColor(key)/unsetEdColor()`, `setEdMark(key)/unsetEdMark()`, `setEdCallout(kind)/unsetEdCallout()` (lift, keeps text), and `insertEdVideo({ src, title })`, which refuses any `src` that fails `VIDEO_SRC`. Exports `PALETTE`, `CALLOUT_KINDS` and `VIDEO_SRC` (a copy of the server regex, commented to stay equal).

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1 Extensions | f3b20f2 | palette, callout, video (+ React NodeView with click overlay), buildExtensions |
| 2 RichEditor, source mode, skeleton, CSS | 92aafa2 | editor chrome CSS appended after the 06-03 block (untouched) |
| 3 Toolbar | a798484 | also fixes two Task 2 effects and the pretty-printer (see deviations) |
| Review fixes | dd5f97e | source-mode save baseline, Office paste, iframe tabindex |

## Verification

- `bun run typecheck`, `bun run lint` and `bun run build` exit 0 (Node 24, from the worktree).
- All plan acceptance greps pass.
- Ad-hoc Playwright + esbuild harness, kept in the git-ignored `.cache/w607/` and not committed:
  - **Schema check:** the fixture and a dirty sample go through `new Editor(...).getHTML()` and then `sanitizeRich(html, profile, 'save')`, giving `removed = []` in all 4 cases. The dirty sample contains h1/h5, `text-align:left|justify`, `ol start/type`, links with `title/class/target/rel`, a `javascript:` link, a free colour span, a bare `mark`, a table with `style`/`colgroup`/`align`, a remote image, an image `title`, a foreign iframe and an unknown callout kind. Output example: `<div class="ed-video"><iframe src="…" title="Vidéo YouTube" allowfullscreen="true"></iframe></div>`.
  - **Mounted RichEditor:** 22 toolbar items in S5 order with one tab stop. ArrowRight, End, wrap and Home work, and disabled items are skipped. Alt+F10 lands on the last active item. Esc returns to the surface. The Style menu applies h2 and focus stays in the editor; Esc in an open menu returns to the trigger. Callout, colour and table insertion work, the in-table menu shows its 8 items with « Ligne d'en-tête » checked, Ctrl+S calls `onSaveShortcut`, and in source mode only « Source HTML » stays enabled. Leaving source mode turns `<h1 onclick style><script>` into `<h2>Nouveau</h2><p>texte</p>`. `setHTML(…, { clearHistory: true })` disables Annuler. The description variant has 16 items (no hr, image, video, table, code or callout).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Correctness] Extra attribute leaks closed**
- **Found during:** Task 1 (reading the 3.35 sources)
- **Issue:** Pattern 2 does not cover several attributes, and each would show up in the cleaning report after any paste:
  - TableCell/TableHeader `align` renders `style="text-align"` on th/td, and `colwidth` comes from pasted colgroups;
  - OrderedList renders `start`/`type`;
  - Link parses `title`/`class`;
  - Image parses `title`;
  - Paragraph ships a `Mod-Alt-0` shortcut.
- **Fix:** an `only()` helper keeps contract attributes only. StarterKit children are patched through `StarterKit.extend({ addExtensions })` so no transitive package is imported. TableKit is configured with `table/tableCell/tableHeader: false`, and extended versions replace them (`resizable: false` appears once).
- **Commit:** f3b20f2

**2. [Rule 1 - Bug] useEffect returning the callback's value**
- **Found during:** Task 3 browser check
- **Issue:** `useEffect(() => onDirtyChange?.(dirty))` returned the callback's result. React treated it as a cleanup and crashed with « destroy is not a function ».
- **Fix:** block bodies.
- **Commit:** a798484

**3. [Rule 1 - Bug] Pretty-print split nested blocks**
- **Issue:** the regex version put every `</p>` inside table cells and callouts on its own line.
- **Fix:** `<template>`-based top-level split, with an exact inverse for the dirty check.
- **Commit:** a798484

**4. [Rule 1 - Bug] Source-mode save path reported dirty after a clean save**
- **Found during:** final review
- **Issue:**
  - `setHTML()` in source mode updated the textarea state asynchronously, so a `markSaved()` in the same tick took the pre-cleaning text as its baseline.
  - Sanitizer output is not schema-stable (`<br />`, `text-align:center`), so switching back to visual after a clean save also reported dirty.
- **Fix:**
  - `sourceRef` is now updated synchronously in `setHTML`.
  - When the textarea was clean at toggle-back, the baseline becomes the schema output.
- **Commit:** dd5f97e

**5. [Rule 1 - Bug] Office paste opened the image dialog**
- **Issue:** Excel and Word put a PNG of the selection on the clipboard next to `text/html`. `handlePaste` checked for files first, which broke D-21 table paste.
- **Fix:** the image dialog opens only when the pasted HTML has no text.
- **Commit:** dd5f97e

**6. [Rule 2 - a11y] Editor iframe `tabIndex={-1}` removed**
- axe `frame-focusable-content` (serious) flags an iframe with `tabindex=-1` that has focusable content.
- **Commit:** dd5f97e

Browser re-check, all PASS:
- **Source-mode save:** source edit, then `setHTML` + `markSaved` in the same tick, ends `dirty:false`, and the editor stays clean back in visual mode.
- **Video NodeView:** the `.ed-video-overlay` click selects the node (`.ProseMirror-selectednode`), and Delete removes it.
- **Office paste:** HTML plus a PNG file pastes the table.

**7. Plan text vs. environment:** verification ran from the worktree on Node 24, not the plan's `cd` to the main checkout with fnm Node 22, as the orchestrator instructed.

## Notes for downstream plans

- **06-13 round trip:** 06-13 checks only `removed` (no byte comparison), and that passes. The editor's output still differs from the fixture bytes in three ways:
  - `text-align: center;` instead of `text-align:center`;
  - no `<thead>` (Tiptap tables have no thead; header cells sit in the first `tbody` row);
  - `<p><img></p>` becomes `<p></p><img>`, because the image is a block node (`inline: false` per plan).
- **06-16:** the code block is plain `@tiptap/extension-code-block` with the `language-` class and no language picker. The S5 language `Select` and lowlight colouring belong to 06-16.
- **06-08:** Link `isAllowedUri` accepts `isSafeLink(url)` (http/https or root-relative) or `mailto:`.
- **Ctrl+K** opens the link dialog. Without the 06-08 dialog it only sets state.
- **Tooltip shortcuts** show « ⌘ » on macOS (`navigator.platform`, read after mount).

## Known Stubs

- `courseId`, `imageMaxMb`, `dialog` and `pendingImageFile` are accepted or held but not read until 06-08 mounts the dialogs. This is intentional, per the plan's scope.

## Self-Check: PASSED

- All 9 created files exist; app.css modified.
- Commits f3b20f2, 92aafa2, a798484, 7d36fee, dd5f97e present on the worktree branch.
