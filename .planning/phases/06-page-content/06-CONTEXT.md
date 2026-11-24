# Phase 6: Page Content - Context

**Gathered:** 2026-11-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Teachers create and edit rich text pages with a Tiptap-class WYSIWYG editor (headings, formatting, lists, links, tables, images, YouTube/Vimeo videos, code blocks, a sanitized HTML source mode), and learners read the sanitized render in `/courses/:id/learn`. Requirements PAGE-01..08. The phase also replaces the current « Nouveau contenu » dialog with a Moodle-style type chooser, because a page is created from it.

Out of the phase: autosave and revisions (EDITOR-V11-01, v1.1), file/video upload content and S3 storage (Phase 7), URL content embed preview beyond YouTube/Vimeo (Phase 8), notifications.

**Scope warning for the planner:** the discussion added a type chooser, a creation form, an image upload pipeline (copy from URL, optimisation, orphan purge), two size-cap settings and documentation on top of the 3 roadmap plans (06-01 editor, 06-02 media, 06-03 sanitization and student view). Re-estimate against the v0.1 date (2026-12-20) and say which plan drops first if it does not fit.

</domain>

<decisions>
## Implementation Decisions

### Carried forward (not re-asked)
- Editor class decided 2026-10-31 (RECONCILIATION C1): Tiptap-class WYSIWYG "better than TinyMCE", source mode for raw HTML and code blocks, allow-list sanitizer on save AND on render; no script, event handler or `javascript:` URL ever executes (PAGE-06, PAGE-08). Typed JSON blocks and revisions stay in v1.1.
- Phase 5.4: edit mode edits in place, no page switch; stay close to Moodle; the header is on every page.

### Where the page is written
- **D-01:** Adding content opens a Moodle-style **type chooser** (« Ajouter une activité ou ressource »): a grid of cards (icon, name, one-line description) grouped as Ressources (Page, Fichier, Lien, Vidéo) and Activités (Devoir, Quiz), then « Ajouter ». Favourites, search and the store link are not built.
- **D-02:** Choosing **Page** opens a full creation form modelled on Moodle « Ajout Page »: Nom (required), Description (rich, same editor) with « Afficher la description sur la page de cours », Contenu de la page (the editor), collapsed sections **Disponibilité** (published, available from/until: the builder details panel fields) and **Achèvement** (manual / on view, existing `completionType`). Buttons « Enregistrer et revenir au cours », « Enregistrer et afficher », « Annuler ». Not kept: Apparence, Tags, « Envoyer une notification ». The form carries the site header like every page.
- **D-03:** Other types keep their current minimal form for now (Phases 7-8 rework them); the chooser only routes to it.
- **D-04:** Later edits of the **page body happen in place on `/courses/:id/learn`** when edit mode is on: the shown page turns into the editor. A « Paramètres » action on the page reopens the D-02 form (title, description, availability, completion).
- **D-05:** **Explicit « Enregistrer » button, no autosave** in v0.1. The owner accepts autosave only together with a way back to earlier versions, i.e. with revisions in v1.1. Safety nets in v0.1: editor undo/redo, « Annuler les modifications » (back to the last saved state, nothing saved), the leave guard on unsaved changes (same prompt pattern as the builder), conflict check with the existing `updatedAt` token.
- **D-06:** « Afficher la description sur la page de cours » shows the description under the content title in the course outline (`/courses/:id` « Cours » tab). It needs a stored flag; the learner outline still sends no description when the flag is off.

### Allowed formatting (replaces the provisional allow-list of 2026-11-17)
- **D-07:** Text colour from a **theme palette only**: 5-6 named colours (e.g. Accent, Succès, Attention, Danger, Discret) stored as named classes, defined with theme tokens so they stay readable in light and dark mode. No free colour, no inline `color` in stored HTML.
- **D-08:** **Highlight** from the same palette (named classes).
- **D-09:** 3-4 **predefined callouts**: « À retenir », « Attention », « Exemple », « Conseil », inserted from the toolbar, theme colour and icon, readable in dark mode.
- **D-10:** Tools: headings, bold, italic, underline/strike, lists, links, tables (PAGE-02, PAGE-05), **text alignment**, **blockquote**, **horizontal rule**, code blocks. **No free font size** (heading levels keep the structure accessible).
- **D-11:** The sanitizer allows exactly what the editor produces: a short documented set of named classes via `allowedClasses` instead of free `class`; inline styles reduced to what the editor emits (alignment at most). The provisional style allow-list in `app/helpers/sanitize_html.ts` is replaced.

### Images and videos
- **D-12:** Image **upload** from the editor, plus image **by URL copied to the server** at insertion: CSP `img-src` stays unchanged, no third-party tracking of learners, the image survives the source going away. Guards: size cap, image types only, no internal or private addresses (SSRF), timeout.
- **D-13:** Types JPG, PNG, WebP, GIF; **SVG excluded**. **Alt text required** at insertion, with an « Image décorative » checkbox (empty `alt`).
- **D-14:** **Size cap at two levels**, as in Moodle: platform setting (default 5 MB, admin settings screen from Phase 5.1) and a per-course setting in the course « Paramètres » that cannot exceed the platform cap. No per-activity level. The cap applies to the file sent, before optimisation. Owner: "the smaller the better".
- **D-15:** **Server optimisation**: resize to at most 2000 px on the long side, convert to WebP, strip metadata (EXIF, GPS). Adding `sharp` is accepted.
- **D-16:** Storage follows the Moodle pattern on our Phase 4 store: files outside the webroot, deduplicated by SHA-256, served through an access-checked route (like `files.download`). An image uploaded during editing is unattached until the page is saved; **unattached images are purged after 48 h by the nightly job** (same cron as `trash:purge`).
- **D-17:** **Videos** in pages: YouTube (`youtube-nocookie.com/embed`) and Vimeo (`player.vimeo.com/video/<id>?h=<hash>`) player embeds only; `frame-src` allows only those two hosts; any other URL becomes a plain link. The same conversion fixes the Vimeo case of the « Vidéo » content in `/learn` (folded todo).

### Source mode and cleaning
- **D-18:** Saving HTML that contains disallowed parts **succeeds, cleans, and tells the teacher what was removed** (e.g. « 2 éléments retirés : script, attribut onerror »); the editor then shows the cleaned version. Sanitizing runs on save AND on render.
- **D-19:** **Code blocks with a language picker and syntax highlighting**; no script ends up in stored content (highlighting either rendered to plain spans or applied client-side outside the content).
- **D-20:** **Existing pages**: no bulk migration. The new allow-list applies at render at once; stored HTML is cleaned the next time the teacher saves. Free colours that cannot map to the palette are dropped.
- **D-21:** **Paste from Word / Google Docs** keeps structure (headings, lists, bold, links, tables) and drops fonts, sizes and colours.

### Documentation
- **D-22:** Document in the **README first**, then `docs/` where needed: the two-level size cap, image optimisation (resize, WebP, metadata stripping), copy-from-URL, the 48 h orphan purge and its cron, the allowed formatting. The owner wants the media handling put forward as an LMS selling point.

### Owner answers after research (2026-11-24)
- **D-23:** Platform image cap range 1–20 Mo, default 5 (multipart limit stays 20 MB).
- **D-24:** The builder details panel shows a page description read-only with a link to « Paramètres »; it never overwrites rich text with plain text.
- **D-25:** Plan the full scope; if late, drop in this order: copy-from-URL, code colouring, per-course cap, rich description.
- **D-26:** Legacy page images (`/uploads/`, external URLs) may disappear at render: only demo data exists. Document it.

### Claude's Discretion
- Local draft recovery in the browser (offer to restore after a crash) — nice to have, cheap; include if it stays small.
- Exact palette names and colours, callout icons, toolbar layout and order, chooser card copy (UI-SPEC settles them).
- How the form route is named and whether it is one Inertia page for create and settings.
- Tiptap extensions choice and the code highlighting library (research).

### Folded Todos
- **`2026-11-17-rethink-html-handling-in-course-activities`** — the provisional allow-list after the 2026-11-17 stored XSS (`9f4e70c`, `b2ae513`). Answered by D-07..D-11 and D-18..D-21: rich editor with source mode, theme-owned colours and named classes, dark-mode readability, sanitizing on save too. SEO stays irrelevant (learn page behind login).
- **`2026-11-03-video-embeds-blocked-by-csp`** — Vimeo blocked, non-YouTube URLs put in `<video>`. Answered by D-17 for page embeds and the « Vidéo » content in `/learn`. Video file upload stays in Phase 7.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase scope and prior decisions
- `.planning/ROADMAP.md` § « Phase 6: Page Content » — goal, success criteria 1-6, plans 06-01..03
- `.planning/REQUIREMENTS.md` — PAGE-01..08; EDITOR-V11-01 (what stays in v1.1)
- `.planning/RECONCILIATION-2026-10-31.md` §8 (C1) — owner's editor decision
- `.planning/phases/05.4-editable-course-page-in-edit-mode/05.4-CONTEXT.md` — edit mode in place, tabs, learner outline rules
- `.planning/phases/05.4-editable-course-page-in-edit-mode/05.4-UI-SPEC.md` — current course page and builder visual contract
- `.planning/phases/999.1-security-audit-remediation/` — open security backlog (SEC-01, SEC-12 touch the same pages)

### Folded todos
- `.planning/todos/pending/2026-11-17-rethink-html-handling-in-course-activities.md`
- `.planning/todos/pending/2026-11-03-video-embeds-blocked-by-csp.md`

### Codebase maps
- `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/CONVENTIONS.md`, `.planning/codebase/TESTING.md`

### Owner references (screenshots shared 2026-11-24, not stored)
- Moodle « Ajouter une activité ou ressource » chooser — model for D-01
- Moodle « Ajout Page » form (Généraux / Contenu / collapsed sections, two save buttons) — model for D-02

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `app/helpers/sanitize_html.ts` `sanitizeRichText` (sanitize-html 2.18): render-time sanitizer to replace with the D-11 allow-list and call on save as well.
- `app/services/file_storage_service.ts`: storage outside the webroot, SHA-256 dedup, sharded dirs, `projectRoot()` survives rebuilds. Base for image storage (D-16).
- `app/controllers/files_controller.ts`: per-course access check for downloads (published / archived / draft rules) — model for serving page images.
- `inertia/lib/safe_url.ts` `youtubeEmbedUrl()`: extend with Vimeo (D-17).
- `config/shield.ts`: `imgSrc ['self','data:','blob:']`, `frameSrc ['https://www.youtube-nocookie.com']` — add only `https://player.vimeo.com`.
- `inertia/lib/builder_save_queue.ts` `sendJson` + leave-guard pattern (`router.on('before')` + `beforeunload`): reuse for the in-place page editor's unsaved-changes guard.
- `app/validators/course_content.ts` `updateContentValidator` already accepts `content` and the `updatedAt` conflict token.
- `AppSetting` + admin settings screen (Phase 5.1) for the platform size cap; course « Paramètres » (`inertia/pages/courses/edit.tsx`) for the course cap.
- `TrashPurgeService` / `node ace trash:purge` nightly job: hook the orphan-image purge on the same schedule.
- `inertia/components/builder/details-panel.tsx`: availability fields to reuse in the D-02 form.

### Established Patterns
- Page body is today only set in the « Nouveau contenu » dialog (`inertia/components/builder/course-editor.tsx` ~l.1020-1110, raw HTML textarea); nothing edits it afterwards. That dialog is replaced by D-01/D-02.
- `/learn` renders page HTML with `dangerouslySetInnerHTML` inside `prose dark:prose-invert` (`inertia/pages/courses/learn.tsx` ~l.356) after server-side `sanitizeRichText` in `CourseContentsController.learn` (~l.169).
- `courseEditing.canEdit` (CoursePolicy `toggleEditMode`) is already shared on `/learn`; `EditModeSwitch` maps `courses/learn`.
- Controllers do not call `hasAnyRole(` (enforced by `check:debt`); authorization goes through `CoursePolicy`.
- JSON columns via `jsonColumn()` / `jsonColumnConfig`; boolean columns via `booleanColumn`; migrations must run on PostgreSQL, MySQL/MariaDB and SQLite.

### Integration Points
- New routes: image upload, image-from-URL import, image serving; page create/settings form; in-place body save (existing `PUT` content endpoint).
- Migrations: description-display flag on contents (D-06), per-course image size cap (D-14), image/attachment tracking for orphan purge (D-16); platform cap in `AppSetting`.
- GDPR: uploaded images are teacher course material, not personal data fields; still check `AccountController.exportData` scope if images are linked to the uploader.

</code_context>

<specifics>
## Specific Ideas

- Owner on autosave: « Je suis pour l'auto-enregistrement seulement s'il y a un moyen pour l'utilisateur de revenir à des versions précédentes […] On va rester dans un premier temps sur le bouton enregistrer pour qu'il ait la possibilité d'annuler s'il se rend compte qu'il a fait une erreur. »
- Owner on limits: « le plus petit, le mieux, avec un maximum de politique d'optimisation […] un champ éditable au niveau du cours et au niveau de la plateforme, comme c'est le cas dans Moodle. »
- Owner wants the media strategy (optimisation, purge, size caps) documented and used as an argument for the LMS.
- Moodle comparison given to the owner: Moodle hotlinks external images by URL; Edonis copies them (stricter: GDPR, durability).

</specifics>

<deferred>
## Deferred Ideas

- Autosave with revisions / version history — v1.1 with EDITOR-V11-01.
- Chooser favourites, search, « Magasin » link — later, once there are more than 6 types.
- « Envoyer une notification de modification de contenu » — needs a notification system (Communication, Phase 2 roadmap).
- Apparence and Tags sections of the Moodle form.
- External / S3 storage, storage migration and space optimisation strategy, video file upload — Phase 7 (owner: « ça viendrait dans les paramètres de la plateforme et ça me va de garder ça pour la phase 7 »).
- Per-activity size cap (Moodle's third level).

### Reviewed Todos (not folded)
- `2026-10-20-course-creation-requests-with-save-and-publish-buttons` — course creation workflow, not page content; stays deferred.

</deferred>

---

*Phase: 06-page-content*
*Context gathered: 2026-11-24*
