# Phase 3.2 deferred items

Out-of-scope findings logged during execution (not fixed by the plan that found them).

## From plan 03.2-01

- **`/courses/1/outline` returns 500 at base (pre-existing).** SSR throws `TypeError: Cannot read properties of undefined (reading 'forEach')` at `inertia/pages/courses/outline.tsx:119` (`getModuleProgress` reads `child.contents` of a nested module that has none in the props). Seen as student on the seeded DB. Not captured in `tmp/32-shots/base-all/before/`. The 3a screenshot batch (`outline`, `/courses/1/outline`) will fail its exit code until this is fixed; plan 3a restyles that page and is the natural place to fix it (or a separate fix commit before 3a).
- **Skip link stays invisible when focused (pre-existing, expected to be fixed in 1b).** `state-skip-link-focus` shows focus on « Aller au contenu principal » but nothing visible: the hand-written `.sr-only` rule in `app.css` beats `focus:not-sr-only` (RESEARCH Pitfall 7 / `.sr-only` finding).

- 2026-11-28: FIXED in the commit after 71f6b0c — `/courses/:id/outline` 500 (sub-section `children` not preloaded → `module.children.forEach` on undefined); progress bars got French aria-labels. Guarded by the « course outline with sub-sections renders for a student » case in tests/browser/accessibility.spec.ts. The outline route can go back into the 1b shot list.

## From plan 03.2-06

- **In-progress icon on the current learner sidebar item (pre-existing):** on the coral `bg-accent` current item, the `Play` in-progress icon is about 1.9:1 (light) and 1.4:1 (dark) against the accent with `text-info`, and similarly low before (`text-blue-500`). S-6's 3:1 holds on the page background, not on the current item. Fix idea: on the current item, let the progress icon inherit the text colour.
- **Raw English values on course pages (copy):** the permission level (`view`, `edit`, `manage`) in the « Informations » tab of `/courses/:id`, and course levels (« Beginner », « Intermediate ») on `/courses`, come straight from the DB.
- **Catalogue card cursor:** `Card variant="interactive"` gives `cursor-pointer` to the whole card on `/courses`, but only « Voir le cours » navigates. This is checkpoint row 5 of 2b; making the whole card a link would be the structural fix.
