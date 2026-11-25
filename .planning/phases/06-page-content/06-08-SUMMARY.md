---
phase: 06-page-content
plan: 08
subsystem: page-content / editor
tags: [tiptap, editor, dialogs, upload, leave-guard, a11y]
requires:
  - 06-05 (POST /courses/:id/images contract)
  - 06-07 (RichEditor, dialog / pendingImageFile state, insertEdVideo)
provides:
  - inertia/lib/unsaved_guard.ts (useUnsavedGuard, shouldGuardVisit re-export, UNSAVED_PROMPT)
  - inertia/lib/leave_guard.ts (pure shouldGuardVisit)
  - inertia/lib/upload_image.ts (uploadImage, formatMo, formatCap)
  - inertia/components/editor/dialogs/{link,video,image}-dialog.tsx
  - inertia/components/editor/code-block-view.tsx (language Select)
affects:
  - 06-11 (page form: useUnsavedGuard + disarm), 06-12 (in-place editor), 06-13 (browser tests), 06-16 (lowlight on the same code block), 06-17 (« Depuis une adresse » tab)
tech-stack:
  added: []
  patterns:
    - pure rule module + React hook module (like save_queue / builder_save_queue) so unit tests stay out of DOM/Inertia types
    - dialogs mounted conditionally from the `dialog` state (fresh state per open), editor refocused by rich-editor on close
key-files:
  created:
    - inertia/lib/unsaved_guard.ts
    - inertia/lib/leave_guard.ts
    - inertia/lib/upload_image.ts
    - inertia/components/editor/dialogs/link-dialog.tsx
    - inertia/components/editor/dialogs/video-dialog.tsx
    - inertia/components/editor/dialogs/image-dialog.tsx
    - inertia/components/editor/code-block-view.tsx
    - tests/unit/unsaved_guard.spec.ts
  modified:
    - inertia/components/editor/extensions/index.ts
    - inertia/components/editor/rich-editor.tsx
decisions:
  - « Texte brut » stores no class (language null); a loaded language-plaintext also shows as « Texte brut »
  - Leave guard disarm() uses a ref so disarm() + router.visit() in the same tick does not prompt; it re-arms when dirty changes
  - Video dialog inserts an unrecognised address as a link when isSafeLink (http/https or platform path)
  - « unreadable » copy extended — « Ce fichier n'est pas une image lisible, ou c'est une animation trop longue. Essayez une autre image. » — because the 40 MP cap counts every GIF frame
  - Pasted/dropped image files are only intercepted when the editor has a courseId; a drop moves the caret to the drop point first
metrics:
  duration: ~1h
  completed: 2026-11-25
---

# Phase 06 Plan 08: Editor dialogs, code-block language, leave guard Summary

This plan adds the S7 link, video and image dialogs, the code-block language picker and the shared leave guard to the 06-07 editor:
- **Link dialog:** accepts https, http, mailto and single-slash platform paths, and refuses the rest with the S7 message.
- **Video dialog:** detects YouTube and Vimeo live; any other address is inserted as a link.
- **Image dialog:** uploads over XHR with progress and CSRF, maps every S7 error, and requires alt text or « Image décorative ».
- **Code-block picker:** a 16-language `Select` sits in a React NodeView.
- **Leave guard:** `useUnsavedGuard` prompts « Vous avez des modifications non enregistrées. Quitter sans enregistrer ? », including on `POST /edit-mode`.

## API for downstream plans

```ts
import { useUnsavedGuard } from '~/lib/unsaved_guard'
const guard = useUnsavedGuard(dirty)   // Inertia 'before' + beforeunload while dirty
guard.disarm()                          // right before navigating after a successful save (S3)
```

`uploadImage(courseId, file, onProgress, signal?)` resolves one of two shapes:
- `{ ok: true, fileId, url, width, height, size }`;
- `{ ok: false, code: 'too_large'|'type'|'svg'|'unreadable'|'failed'|'session', size?, cap? }`.

It never rejects. A 413 maps to `too_large`. A redirect, or a response that is not JSON, maps to `session`.

`RichEditor` now uses `courseId` and `imageMaxMb`. With no `courseId`, the image dialog never mounts and pasted or dropped files are left to the default handling.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1 Leave guard | be7d2f6 | test + implementation in one commit (see TDD note) |
| 1 fix | 9417afd | pure rule moved to `leave_guard.ts` (see deviation 1) |
| 2 Link/video dialogs, code-block picker | d3deec0 | |
| 3 Image dialog, upload helper, paste/drop | 3a0e1a7 | |
| Review fix | 53aaeec | inclusive link mark (see deviation 3) |

## Verification

- `node ace test unit --files=tests/unit/unsaved_guard.spec.ts`: 3 tests passed.
- `bun run typecheck`, `bun run lint` and `bun run build` exit 0.
- `tsc -p inertia/tsconfig.json` reports no errors in the new or changed files. That project already had 185 errors elsewhere, which this plan does not touch.
- All plan acceptance greps pass:
  - the three link titles on 3 lines;
  - the three video status strings on 3 lines;
  - « Texte brut » appears once;
  - the five image errors on 5 lines;
  - no `target=` in the link dialog and no « Depuis une adresse » in the image dialog.
- **Browser harness:** an esbuild bundle of `RichEditor` plus Playwright with mocked image routes, kept in the git-ignored `.cache/w608` and deleted afterwards. 33 of 34 routed checks pass, plus 4 of 4 for the CSRF case against a real server:
  - **Link:**
    - Ctrl+K on a selection applies `<a href="/courses/2">monde</a>`;
    - `javascript:` and `//evil.test` are refused;
    - focus returns to the surface;
    - « Modifier le lien » and « Retirer le lien » work.
  - **Video:** YouTube and Vimeo are recognised, another address becomes « Insérer le lien », `ftp:` shows the error, and the embed is inserted with `title="Vidéo YouTube"`.
  - **Code block:** a loaded `language-python` shows « Python ». JavaScript stores `language-javascript`, Texte brut stores `<pre><code>`, and the select disappears outside the block.
  - **Image errors:**
    - the help line reads « 2,5 Mo maximum »;
    - SVG, `.bmp` (« Format non accepté (bmp) ») and the client-side size limit (« 3 Mo pour 2,5 Mo maximum ») are refused before sending;
    - a 413 shows the too-large message, and a 422 `unreadable` shows its message;
    - a CSRF 302 redirect and a non-JSON 500 both show « L'envoi a échoué » with « Réessayer ».
    - These last two ran against a real `node:http` server, because Playwright's fulfilled 302 hangs XHR.
  - **Image insert:**
    - after upload the preview reads « a.png · 184 Ko »;
    - an empty alt shows the error and focuses `#image-alt`;
    - a decorative image stores `<img src="/courses/1/images/5" alt="" width="640" height="480">`.
  - **Image edit and paste:**
    - selecting the image opens « Modifier l'image » with decorative checked, and « Enregistrer » updates the alt without duplicating the image;
    - pasting an image file opens the dialog preloaded;
    - after « Annuler », the next « Image » opens empty.
  - No page errors.
- The sanitizer keeps `alt=""`: the existing `tests/unit/rich_html.spec.ts` asserts it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Backend typecheck broken by the unit test import**
- **Found during:** Task 2 typecheck
- **Issue:** the root `tsc` excludes `inertia/`, but it still followed `tests/unit/unsaved_guard.spec.ts` into `unsaved_guard.ts` and its React and Inertia imports. That caused `window` and `BeforeUnloadEvent` errors, and it changed how three `tests/browser` files typecheck. The base typecheck was clean.
- **Fix:** `shouldGuardVisit` now lives in a pure `inertia/lib/leave_guard.ts`, the same split as `save_queue.ts` and `builder_save_queue.ts`. `unsaved_guard.ts` re-exports it, and the test imports the pure module. The trivial `UNSAVED_PROMPT` assertion was dropped; the acceptance grep covers that string.
- **Commit:** 9417afd

**2. [Rule 1 - a11y lint] `autoFocus` removed from the dialog inputs**
- `jsx-a11y/no-autofocus`. Radix Dialog already focuses the first field, which is the address input.
- **Commit:** d3deec0

**3. [Rule 1 - Bug] Inserted links swallowed the text typed after them**
- **Found during:** final review
- **Issue:** the Link mark is `inclusive` when `autolink` is on. After the link dialog, or the video dialog's link fallback, inserted text with an empty selection, the next typed characters went inside the `<a>`.
- **Fix:** `.unsetMark('link')` after `insertContent`.
- **Verified in the browser:** this produces `<a href="https://example.com">le site</a> suite`.
- **Commit:** 53aaeec

**4. Plan text vs. environment**
- Verification ran from the worktree on Node 24 (orchestrator instruction), not with `cd` to the main checkout on fnm Node 22.

## TDD Gate Compliance

Task 1 is `tdd="true"`, but the spec and the implementation landed together in be7d2f6, with no separate RED commit. The spec was written against the behaviour block and passes; the RED/GREEN split is missing from the git history.

## Notes for downstream plans

- **06-13:** match the image `unreadable` error on the prefix « Ce fichier n'est pas une image lisible ». The full copy extends S7.
- **Code block:** the NodeView wraps `<pre>` in a `div[data-node-view-wrapper]`. In the editor only, `.ed-content > :first-child { margin-top: 0 }` therefore does not reach a code block that opens the page. Stored HTML is unaffected.
- **`leave_guard.ts`** is an extra file not listed in `files_modified`.

## Known Stubs

None. `useUnsavedGuard` has no caller yet: 06-11 and 06-12 mount it, as planned.

## Threat Flags

None. The XHR upload goes to the existing 06-05 endpoint. T-06-27..T-06-30 are mitigated as planned:
- **T-06-27:** link allow-list.
- **T-06-28:** the `X-XSRF-TOKEN` header is sent; a CSRF redirect is detected and shown as a failure, never followed as success.
- **T-06-29:** `videoEmbed` matches exact hosts.
- **T-06-30:** the guard covers `POST /edit-mode`, with a unit test.

## Self-Check: PASSED

- All 8 created files exist, and the 2 modified files are committed.
- Commits be7d2f6, 9417afd, d3deec0, 3a0e1a7 and 53aaeec are on the worktree branch.
