---
phase: 06-page-content
plan: 11
subsystem: page-content
tags: [page-form, inertia, editor, leave-guard, browser-tests]
requires:
  - 06-07 RichEditor / EditorSkeleton
  - 06-08 useUnsavedGuard
  - 06-09 page_form props and POST/PUT endpoints
provides:
  - "inertia/pages/courses/contents/page_form.tsx (S3, create + settings modes)"
  - "tests/browser/page_form.spec.ts (4 tests)"
affects: [06-10 type chooser target, 06-14 description editor swap]
tech-stack:
  added: []
  patterns: [editor HTML injected in useForm.transform at click time, client-mounted lazy editor]
key-files:
  created:
    - inertia/pages/courses/contents/page_form.tsx
    - tests/browser/page_form.spec.ts
  modified: []
decisions:
  - "Title and content are checked together on the client, so an empty submit shows both errors at once; the content check mirrors the server isEmptyRich (media alone counts as content)"
  - "Submits use preserveState: true so the editor body (not in form data) survives a server error or a flash redirect back"
  - "Settings sends updatedAt from the current props at click time, so a retry after a conflict uses the fresh token"
  - "The editor renders only after mount (EditorSkeleton on the server), so SSR never imports Tiptap"
  - "Field labels pass font-bold over Label's font-medium (weights 400/700 only)"
metrics:
  duration: ~35 min
  completed: 2026-11-25
  tasks: 2
  files: 2
requirements: [PAGE-01]
---

# Phase 06 Plan 11: Page form Summary

This plan adds the S3 page form, a single Inertia page with two modes:
- **Create mode** (« Nouvelle page »): sections Généraux and Contenu (lazy `RichEditor`, full variant), then Disponibilité and Achèvement, both collapsed.
- **Settings mode** (« Paramètres de la page »): the same form without Contenu.

Saving:
- The sticky footer has « Enregistrer et revenir au cours », « Enregistrer et afficher » and « Annuler ».
- Settings mode sends `updatedAt` with the save.
- Dates are sent back as `YYYY-MM-DD`.

Errors and leaving:
- Each error shows under its field. Focus goes to the first invalid one: the title, then the editor.
- A dirty form or editor arms `useUnsavedGuard`. A successful save disarms it.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| T1 page_form.tsx | b3ad1c1 | create + settings modes, `AppLayout width="narrow"` |
| T2 browser spec | 92a4bd4 | 4 tests (empty submit and focus, save and display a draft, settings save, leave prompt) |

## Verification

- `node ace test browser --files=tests/browser/page_form.spec.ts`: 4 of 4 passed, twice.
  - Run on a private SQLite database (`./tmp/w611.sqlite3`, migrated and seeded), with `PORT=3581` and `CONTENT_STORAGE_PATH=./tmp/storage-w611`. Both were deleted afterwards.
- `bun run typecheck`, `bun run build` and `tsc -p inertia/tsconfig.json` report no errors for the new file.
- `eslint` and `prettier --check` pass on both files.
- Acceptance greps:
  - `AppLayout`: present.
  - Heading strings: present.
  - `useUnsavedGuard`: present.
  - `text-xs`, `font-semibold` and `font-medium`: 0.
  - File length: 386 lines.

## Deviations from Plan

1. **`<details` grep prints 1, not 2.** Both collapsible sections are rendered by one small `Disclosure` component, which contains the single `<details>` element. The DOM still has two `<details>` boxes, Disponibilité and Achèvement. I did not duplicate the markup just to make the grep match.
2. **The content error is linked to the editor from the page.** `RichEditor` has no `aria-describedby` prop, and I left `rich-editor.tsx` untouched because 06-12 and 06-14 use it in parallel. Instead, a `useEffect` sets `aria-invalid` and `aria-describedby="page-content-help page-content-error"` on `#page-content`. It is marked with a `shortcut:` comment, because ProseMirror can reset these attributes on its next update. Spec case 1 asserts the link.
3. **No `<main>` added.** `AppLayout width="narrow"` already renders `main.max-w-4xl.px-4.py-8`.
4. **The back link uses a `ChevronLeft` icon instead of a literal « ← ».** Its accessible name is « Retour au cours ».
5. **Spec case 2 looks for the text in `.ed-content`, not `main`.** `/learn` has no `<main>` landmark. The test also checks that the stored row is a draft page containing « Bonjour ».
6. **Environment.** The plan's fnm Node 22 / main-checkout commands were replaced by the orchestrator's worktree setup: Node 24, a private DB and port 3581.

## Known Stubs

- « Description » is a plain `Textarea`; 06-14 replaces it with the description editor variant, as planned.
- `onSaveShortcut` (Ctrl+S) is not wired on this form.

## Threat Flags

None. T-06-41: the guard is in place and settings sends `updatedAt`. T-06-42: `useForm` sends the CSRF token.

## Self-Check: PASSED

- FOUND: inertia/pages/courses/contents/page_form.tsx, tests/browser/page_form.spec.ts
- FOUND commits: b3ad1c1, 92a4bd4
