---
phase: 06-page-content
plan: 10
subsystem: builder
tags: [builder, type-chooser, page-actions, outline, d-06]
requires:
  - 06-02 show_description column
  - 06-09 pages.create / contents.settings routes, /learn?content= editor
provides:
  - "TypeChooser dialog (inertia/components/builder/type-chooser.tsx) and CONTENT_TYPE_NAMES"
  - "BuilderContent.showDescription; learnerOutline keeps flagged content descriptions"
  - "ItemActionsMenu pageLinks prop (« Modifier la page », « Paramètres »)"
  - "BuilderRowProps.courseId"
affects: [06-11 page form, 06-13 E2E case 7, 06-14 rich description]
tech-stack:
  added: []
  patterns: [native radio cards inside labels, DropdownMenuItem asChild with Inertia Link]
key-files:
  created:
    - inertia/components/builder/type-chooser.tsx
  modified:
    - inertia/lib/builder_tree.ts
    - app/helpers/builder_props.ts
    - inertia/components/builder/builder-row.tsx
    - inertia/components/builder/item-actions-menu.tsx
    - inertia/components/builder/course-editor.tsx
    - tests/unit/builder_tree.spec.ts
    - tests/functional/courses_show.spec.ts
    - tests/browser/builder.spec.ts
decisions:
  - "The flagged description renders as React text with whitespace-pre-line until 06-14 adds the sanitized HTML"
  - "Page row links are real <a href> menu items (Inertia Link), so they can be opened in a new tab and tests read the href"
  - "The chooser scrolls (max-h calc(100vh-2rem)): it is about 770px tall and was cut off at 720px"
metrics:
  duration: ~40 min
  completed: 2026-11-25
  tasks: 3
  files: 9
requirements: [PAGE-01]
---

# Phase 06 Plan 10: Builder entry points for pages Summary

The section « Contenu » button now opens the Moodle-style chooser « Ajouter une activité ou ressource ». Choosing « Page » goes to `/courses/:id/pages/create?section={id}`. Any other type opens the trimmed « Nouveau contenu : {type} » dialog, which no longer has the type select or the raw HTML textarea. In edit mode, a page row's actions menu starts with « Modifier la page » and « Paramètres ». On the course page, a content whose « showDescription » flag is on shows its description under the title for every role, and learners receive that description only when the flag is on.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| T1 D-06 description in outline | b882ce6 | `showDescription` in `BuilderContent`, `loadBuilderStructure` and `learnerOutline`; `RowDescription` in both row kinds; 1 unit test and 1 functional test added |
| T2 type chooser + trimmed dialog | 0a13436 | `TypeChooser`; `#contentType` Select and the `page`/`#content` branch removed; `content` dropped from `contentForm` |
| T3 page row actions + browser tests | 8de7219 | `pageLinks` on `ItemActionsMenu`, `courseId` on `BuilderRowProps`; the existing add flow now goes through the chooser; 2 new browser tests |
| fix | 78c7c82 | The chooser scrolls on short screens |

## Deviations from Plan

1. **[Rule 1 - Bug] The chooser did not fit a 720px-high viewport.**
   - Found during: T3, browser run.
   - Issue: the dialog wrapper centers with `items-center` and has no scroll, so the top and the « Ajouter » button went off screen.
   - Fix: `max-h-[calc(100vh-2rem)] overflow-y-auto` on the chooser's `DialogContent`.
   - Commit: 78c7c82.
2. **Browser tests click the visible card name, not the radio.** The radio is `sr-only` and the card icon covers it, so Playwright's `check()` reports that its click is intercepted. Clicking the name is what a user does. The test then asserts that the radio is checked.
3. **`BuilderRowProps.courseId` added.** The row needs it to build the page links. `course-editor.tsx` passes `course.id`.
4. **Verification environment.** I used the orchestrator's worktree setup instead of the plan's commands: Node 24, `DB_FILENAME=./tmp/w610.sqlite3`, `PORT=3580`. The DB file was deleted afterwards.
5. **Accidental repo-wide Prettier run, reverted.** `bun run format -- <files>` reformatted the whole repo. Every file outside this plan was restored with a path-limited `git checkout` before any commit, so no commit contains unrelated formatting.

## Verification

- `builder_tree.spec.ts` unit: 52/52.
- `courses_show.spec.ts` and `builder_bulk.spec.ts` functional: 32/32.
- `builder.spec.ts` browser: 17/17. This includes the reworked add-content flow, chooser → Page request, and the page row menu hrefs.
- `bun run typecheck`, `bun run lint`, `bun run check:debt` and `bun run build` pass.
- The `inertia/tsconfig.json` check shows only errors that were already there; none are in builder files.
- Acceptance greps:
  - `showDescription`: 3 in `builder_tree.ts`, 1 in `builder_props.ts`.
  - `dangerouslySetInnerHTML` in `builder-row.tsx`: 0.
  - `contentType`/`content` ids in `course-editor.tsx`: 0.
  - « Nouveau contenu : »: 1.
  - « Modifier la page »: 1.
  - `pages/create?section=`: 1.
  - `isNull(…description` in `courses_show.spec.ts`: 2.

## TDD Gate Compliance

T1 was `tdd="true"`, but its tests landed in the same `feat` commit as the code, so there is no separate RED commit. The new unit test (flagged description kept) and the new functional test (learner gets the flagged description) check behaviour that did not exist before the change.

## Known Limits

- The « Page » path is checked only as far as the GET request: `page_form.tsx` comes with 06-11, and 06-13 case 7 covers the full path.
- The chooser was not checked by hand for focus returning to « Contenu » after Esc or « Annuler ». Radix restores focus to the trigger by default, and no test asserts it.
- After a successful create, `contentForm.reset()` puts `contentType` back to `page`, so the closing S2 dialog can briefly read « Nouveau contenu : Page » during its exit animation.

## Known Stubs

None. The description is plain text by design until 06-14.

## Threat Flags

None. T-06-38 is covered by the unit and functional tests, and T-06-39 by React text rendering with 0 `dangerouslySetInnerHTML`. T-06-40 is accepted: the menu items are plain links, and the target routes authorize with `CoursePolicy.edit`.

## Self-Check: PASSED

- FOUND: inertia/components/builder/type-chooser.tsx
- FOUND commits: b882ce6, 0a13436, 8de7219, 78c7c82
