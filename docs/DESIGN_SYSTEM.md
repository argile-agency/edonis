# Design system

Edonis screens are built from a small set of React components in `inertia/components/ui/` (shadcn/ui primitives extended for the LMS) plus a few CSS contracts for course pages. This page lists them, their variants and when to use which. It is written for developers and coding agents.

## Where to see it

`/showcase` (public, linked from `/about` with « Voir la page vitrine ») renders every component below with the real code and fixed sample data, in French, light and dark. Each specimen carries its variant name in small mono type. The page is checked by axe in both themes (`tests/browser/accessibility.spec.ts`, « Showcase » and « Showcase dark »).

The showcase sections live in `inertia/components/showcase/`, one file per section, assembled by `inertia/pages/showcase.tsx`. `section-header.tsx` provides `ShowcaseSection`, `SpecimenRow` and `Specimen`.

## Edonis components

| Component                          | Use it for                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `StatCard` (`stat-card.tsx`)       | A large figure under a short label, in admin stat rows (« Participants 128 »). The value is an `h3`; `valueClassName` sets its colour.                                                                                                                                                                                                                                                                    |
| `MetricCard` (`stat-card.tsx`)     | A titled metric with a bold value, an optional header icon and extra content below (caption, `Progress`). Use it when the figure needs context; use `StatCard` for a bare count.                                                                                                                                                                                                                          |
| `EmptyState` (`empty-state.tsx`)   | A list or table with nothing to show: icon, `h3` title, one-sentence explanation, optional action. Say what will appear and how. Product: course catalogue (`/courses`), course outline (`/courses/:id/outline`, with « Ajouter du contenu » for users who may edit the course).                                                                                                                          |
| `StatusBadge` (`status-badge.tsx`) | Course-plan statuses: `draft` (« Brouillon »), `hidden` (a section nested too deep for learners), `due-soon` (deadline in 3 days or less: tint, border and icon), `due-later` (deadline further away). Use it instead of picking Badge colours by hand for these states. `draft` renders Badge `soft-warning` and `hidden` Badge `soft-accent` (S-2: one « Brouillon » look; builder rows, learner view). |
| `ActionCard` (`action-card.tsx`)   | A dashboard quick link: the whole card is a link (`Card variant="interactive"`) with a tinted icon, a title and a description. `tone`: `primary`, `info`, `success`, `warning` or `destructive` picks the icon tint from the theme (no class props). Product: dashboard.                                                                                                                                  |

## Primitives and their variants

« Product » means a product page uses it today. « Product (grep) » means only the conservative name grep used for contrast decisions finds the word outside `components/ui/` and `components/showcase/` (for example `info` as a tab value, `admin` as a role string), so the variant is treated as used and is not restyled. « Showcase only » means no product page uses it yet: it is there for the owner to choose (see « Refonte visuelle »). « Off the showcase » means it fails WCAG AA and is listed under « Contrast ».

### Badge (`badge.tsx`)

| Variant / prop                                                 | When to use                                                    | Used                                              |
| -------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------- |
| `default`                                                      | A neutral highlight (« Nouveau »)                              | Product                                           |
| `secondary`                                                    | Low-key state (« Archivé »)                                    | Product                                           |
| `outline`                                                      | Optional or neutral label, or the base of a custom tint        | Product                                           |
| `destructive`                                                  | Late, refused, blocked                                         | Product                                           |
| `success` / `warning`                                          | Published, done / waiting                                      | Product                                           |
| `info`                                                         | Information                                                    | Product (grep), showcase                          |
| `accent`                                                       | Featured item (« À la une »)                                   | Showcase only (contrast-fixed)                    |
| `soft-primary`, `soft-success`                                 | The same meanings with less weight, inside dense lists         | Product (home, courses, outline, grades)          |
| `soft-warning`, `soft-destructive`, `soft-info`, `soft-accent` | Same, less weight                                              | Product (`soft-info`, `soft-destructive`: grades) |
| `teacher`, `student`                                           | Role of a person (labels from `inertia/lib/roles.ts`, S-3)     | Product (dashboard)                               |
| `admin`, `manager`                                             | Role of a person (labels from `inertia/lib/roles.ts`, S-3)     | Product (dashboard), showcase                     |
| `size`: `sm`, `default`, `lg`                                  | `sm` in tables, `lg` next to a heading                         | `default` product                                 |
| `dot`                                                          | A small leading dot (presence, live state); never the only cue | Showcase only                                     |
| `icon`                                                         | A leading icon (duration, check)                               | Showcase only                                     |

Course status badges come from `inertia/lib/course_status.ts` (`courseStatusLabel`, `courseStatusVariant`): « Brouillon » `soft-warning`, « Publié » `soft-success`, « Archivé » `secondary`. Used: product (home, `/courses`, `/courses/:id`).

Figure and grade colours (S-4, S-5). `StatCard` / `MetricCard` `valueClassName`: success `text-success`, waiting `text-warning-strong`, information `text-info`, failure `text-destructive`, neutral `text-muted-foreground`. Grades (`getGradeColor`): ≥ 90 `text-success`, ≥ 80 `text-info`, ≥ 60 `text-warning-strong`, below `text-destructive`; the letter and the number stay the main cue. Submission status (gradebook): « Noté » `soft-success`, « Soumis » `soft-info`, « Brouillon » `soft-warning`, « Non soumis » `soft-destructive`, « En retard » solid `destructive`. Used: product (evaluations, grades).

### Button (`button.tsx`)

| Variant / size                                  | When to use                                                                  | Used                                      |
| ----------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------- |
| `default`                                       | The one expected action of the screen (filled, `font-bold`)                  | Product                                   |
| `secondary`                                     | A second filled action                                                       | Product                                   |
| `outline`                                       | Everyday actions, cancel (`font-normal`)                                     | Product                                   |
| `ghost`                                         | Toolbar and nav actions (`font-normal`)                                      | Product                                   |
| `link`                                          | An action that reads as a link                                               | Product                                   |
| `destructive`                                   | Delete, remove for good (behind a confirmation)                              | Product                                   |
| `success` / `warning`                           | Validate / warn-type actions                                                 | Product (grep)                            |
| `info`                                          | Neutral information action                                                   | Product (grep), showcase                  |
| `accent`                                        | Marketing or discovery call to action                                        | Showcase only (contrast-fixed)            |
| `soft-primary`, `soft-success`                  | Secondary actions with a meaning colour                                      | Showcase only                             |
| `soft-warning`, `soft-destructive`, `soft-info` | Same                                                                         | Showcase only (contrast-fixed)            |
| `size`: `sm`, `default`, `lg`, `xl`             | `sm` in rows and toolbars, `xl` for a single hero action                     | `sm`, `default`, `lg` product             |
| `size`: `icon-sm`, `icon`, `icon-lg`            | Icon-only buttons; always give an `aria-label`, icons `aria-hidden`          | `icon`, `icon-sm` product                 |
| `loading`, `leftIcon`, `rightIcon`, `asChild`   | Spinner with `aria-busy`; decorative icons; render a link with button styles | `leftIcon`/`rightIcon`, `asChild` product |

### Card (`card.tsx`)

| Variant / prop                                                                   | When to use                                                                           | Used              |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------- |
| `default`                                                                        | Groups what belongs together: a course, an assignment, a setting                      | Product           |
| `elevated`                                                                       | A featured item that should stand out                                                 | Showcase only     |
| `outline`                                                                        | A flat card in a busy area                                                            | Showcase only     |
| `ghost`                                                                          | Card structure without a frame                                                        | Showcase only     |
| `interactive`                                                                    | The whole card is clickable (hover lift); wrap it in a real link                      | Product           |
| `success`, `warning`, `destructive`, `info`, `accent`                            | A status tint (« Cours publié », « Devoir en retard »); add text that says the status | Showcase only     |
| `padding`: `none`, `sm`, `default`, `lg`                                         | Inner spacing of the direct children                                                  | `default` product |
| `CardHeader`, `CardTitle` (`h3`), `CardDescription`, `CardContent`, `CardFooter` | Card structure                                                                        | Product           |

### Progress (`progress.tsx`)

| Variant / prop                                                   | When to use                                             | Used              |
| ---------------------------------------------------------------- | ------------------------------------------------------- | ----------------- |
| `variant`: `default`                                             | Course or assignment progress                           | Product           |
| `variant`: `success`, `warning`, `destructive`, `info`, `accent` | A coloured bar; the figure must also be written as text | Showcase only     |
| `size`: `sm`, `default`, `lg`                                    | Track height (the indicator follows)                    | `default` product |
| `aria-label` (or `ariaLabel`), `showLabel`, `animated`           | Always label the bar with its figure                    | Product           |

### Alert (`alert.tsx`)

| Variant / prop                   | When to use                                                                                                                                                     | Used              |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `default`                        | A message that stays until read                                                                                                                                 | Product           |
| `success`                        | Confirmation                                                                                                                                                    | Product           |
| `info`, `warning`, `destructive` | Information, warning, error (`warning` text uses `text-warning-strong`)                                                                                         | Product, showcase |
| `dismissible` + `onDismiss`      | A message the user may close (the parent hides it); the « Fermer le message » button then moves focus to `#main-content` (needs `tabIndex={-1}` on that `main`) | Product (learn)   |
| `showIcon`                       | Hide the variant icon when the title already says it                                                                                                            | Product           |
| `AlertTitle`, `AlertDescription` | Alert structure                                                                                                                                                 | Product           |

### Avatar (`avatar.tsx`)

| Export / prop                                    | When to use                                                                                                      | Used                            |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `size`: `xs`, `sm`, `default`, `lg`, `xl`, `2xl` | `xs`/`sm` in lists, `xl`/`2xl` on profiles                                                                       | Product                         |
| `AvatarFallback`                                 | Initials; the only option on public pages (the CSP allows no external image)                                     | Product                         |
| `AvatarImage`                                    | An uploaded photo (`eager` for above-the-fold images)                                                            | Product                         |
| `AvatarGroup` (`max`, `total`, `size`)           | Several people in a row with a « +N » counter                                                                    | Showcase only                   |
| `status`: `online`, `offline`, `busy`, `away`    | Presence dot (hidden from screen readers) plus an `sr-only` « Statut : En ligne / Hors ligne / Occupé / Absent » | Showcase (no product call site) |

### Input (`input.tsx`)

| Prop                   | When to use                                                                            | Used             |
| ---------------------- | -------------------------------------------------------------------------------------- | ---------------- |
| `leftElement`          | A leading icon (search); decorative, the label still names the field                   | Showcase only    |
| `rightElement`         | A trailing unit or hint (« min »); announced with the field through `aria-describedby` | Showcase only    |
| `success`              | The value was checked and is valid (border and icon; say it in `helperText`)           | Showcase only    |
| `error`                | Validation message, wires `aria-invalid` and `aria-describedby`                        | Showcase         |
| `helperText`           | A hint below the field                                                                 | Showcase only    |
| `variant`, `inputSize` | Style without the extras; `sm`, `default`, `lg` heights                                | Defaults product |
| `type="password"`      | Adds the « Afficher / Masquer le mot de passe » toggle                                 | Product          |

Always pair a field with `<Label htmlFor>`.

### Skeleton (`skeleton.tsx`)

| Export           | When to use                                  | Used          |
| ---------------- | -------------------------------------------- | ------------- |
| `Skeleton`       | Any loading shape (the page editor stand-in) | Product       |
| `SkeletonText`   | Paragraph lines                              | Showcase only |
| `SkeletonAvatar` | A round avatar (`sm`, `default`, `lg`)       | Showcase only |
| `SkeletonCard`   | A card with avatar, text and two buttons     | Showcase only |
| `SkeletonStats`  | A stat card                                  | Showcase only |
| `SkeletonTable`  | Table rows (`rows`, `columns`)               | Showcase only |

Skeletons are `aria-hidden`; announce the loading state in text if it lasts.

## CSS contracts: course page content

Callouts and the text palette are not React components. They are CSS contracts on the sanitized HTML that teachers write, rendered inside `.ed-content`:

- `.ed-content`: the wrapper of a rendered page (headings, lists, code, quotes);
- `.ed-callout-*`: the four callouts, keys from `CALLOUTS` in `app/helpers/rich_html.ts`;
- `.ed-color-*` and `.ed-mark-*`: the six-colour text and highlight palette, keys from `PALETTE_KEYS` in the same file;
- `.ed-table` and `.ed-video`: tables and embedded players.

The allowed markup and the sanitizer are described in [docs/PAGE_CONTENT.md](PAGE_CONTENT.md) and enforced by `app/helpers/rich_html.ts`; do not repeat the lists elsewhere.

## Rules

- Pass the caller's classes last in `cn(...)` so they win.
- UI copy is French (« Enregistrer le cours », not « Save »); code, comments and docs are English.
- Filled buttons are `font-bold`; `outline`, `ghost` and `link` are `font-normal`. One filled button per screen.
- Never use colour alone: add text, an icon or a shape (status tints, presence dots, progress colours).
- Merging duplicated markup into a component must keep the rendering identical (D-02); visual changes go to the « Refonte visuelle » phase.
- Showcase specimens are inert (`type="button"`, uncontrolled fields, no external image, no entrance animation).

## Contrast

Variants that fail WCAG AA must not be used on new screens until the « Refonte visuelle » fixes them. Measured by axe on `/showcase` (see `.planning/phases/03.1-design-system-edonis-et-page-vitrine/deferred-items.md`); ratios after 3.2 are computed (sRGB WCAG 2.x, tints composited over `--background`, see `.planning/phases/03.2-refonte-visuelle/03.2-UI-SPEC.md` « 1.1 »):

| Component                   | Variant                             | Failure (3.1)                                                             | Status                                                                                  |
| --------------------------- | ----------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Badge, Button               | `info`                              | white on `--info`: 4.06:1 light, 3.52:1 dark                              | fixed in 3.2: 5.80 light, 6.80 dark                                                     |
| Badge                       | `admin`                             | `text-destructive` on its tint: 3.16:1 dark                               | fixed in 3.2: 5.07 light, 5.13 dark                                                     |
| Badge                       | `manager`                           | `text-info` on its tint: 3.55:1 light, 4.42:1 dark                        | fixed in 3.2: 4.94 light, 5.85 dark                                                     |
| Alert                       | `info`, `warning`, `destructive`    | text on tint: 3.55, 1.91 light; 4.42, 3.16 dark                           | fixed in 3.2: 4.94 / 6.77 / 5.07 light, 5.85 / 7.27 / 5.13 dark (title and description) |
| Alert                       | `success` description               | `opacity-90` gives 3.95:1 light                                           | fixed in 3.2 (`opacity-90` removed at the source): 4.73 light, 5.36 dark                |
| Input `error`, field errors | `text-destructive`                  | 3.42:1 dark on the page background                                        | fixed in 3.2: 5.96 light, 5.87 dark                                                     |
| Avatar                      | `status`                            | not colour: `aria-label` on a role-less span (axe `aria-prohibited-attr`) | fixed in 3.2: dot `aria-hidden`, `sr-only` « Statut : … »                               |
| StatCard                    | `text-yellow-600` / `text-gray-600` | 2.83:1 light / 2.20:1 dark (admin courses)                                | open (admin courses batch)                                                              |

**Destructive fills.** Red text uses `--destructive` (light red in dark). Solid red fills (`bg-destructive`, `hover:bg-destructive/90`) use `--destructive-fill`, a deeper red, with white `--destructive-foreground` in both themes: 6.08:1 light (hover 5.27), 5.14:1 dark (hover 5.80 or more); the fill is 3.05:1 or more against dark surfaces. The owner chose white text on dark-mode delete buttons (checkpoint 1a).

**Warning text.** `--warning` stays a fill colour (icons, borders, `bg-warning` with dark text on it): it is 2.05:1 on the light background, an accepted exception only where the state is also given in text. Text in a warning colour always uses `--warning-strong` through `text-warning-strong` (7.29 light, 8.72 dark on the background; 6.77 / 7.27 on a warning tint).

Nine variants no product page used were fixed in 3.1 (Badge `accent`, `soft-warning`, `soft-destructive`, `soft-info`, `soft-accent`; Button `accent`, `soft-warning`, `soft-destructive`, `soft-info`). Since 3.2 `dark:` follows the site theme (`@custom-variant dark` on `.dark` in `app.css`), not the OS. The 3.1 `[.dark_&]:` accent overrides still work; since the colour utilities are generated, `dark:` would now render the same.

**Theme tokens in Tailwind.** Since 3.2 the theme tokens are wired into Tailwind with `@theme inline` in `app.css` (`--color-<token>: hsl(var(--<token>))`), so any token utility works with any variant and opacity (`bg-info/10`, `border-warning/30`, `hover:bg-muted/50`, `data-[state=active]:bg-background`, `focus-visible:ring-ring`). Do not write colour utilities by hand: an unlayered or hand-written rule beats every Tailwind variant. The only hand-written ones left are the three destructive fills above (`bg-destructive`, `bg-destructive/90`, `hover:bg-destructive/90`, on `--destructive-fill`). Text in a warning colour uses `text-warning-strong`. `tailwind.config.js` is gone (Tailwind v4 reads the theme from `app.css`; `components.json` has `"config": ""`). Menu and select items use `muted` for focus, hover and open states, never `accent`.

## Refonte visuelle

The showcase keeps and shows every variant so the owner can pick them (D-14). Applying them to product pages changes what users see, so it is a separate phase, « Refonte visuelle » (D-15): page by page, each validated by the owner, together with the contrast list above and the visual changes deferred during the design-system phase (two « Brouillon » looks, the raw English `course.status` on `courses/index`, differing admin and teacher status colours, raw Tailwind tones on stat cards and dashboard quick links, page-header spacing, empty states, the approval-queue notice boxes, `<Link><Button>` nesting on `/about` and `/contact`; the English `aria-label`s of `Alert dismissible` and Avatar `status` were fixed in 3.2).

## File size

ESLint warns (does not fail) above 600 lines per file, blank lines and comments skipped (`max-lines` in `eslint.config.js`, D-13). Files already over the limit are split when a phase touches them. Showcase section files stay under 300 lines; a section that grows splits into a sibling `*-variants.tsx`.
