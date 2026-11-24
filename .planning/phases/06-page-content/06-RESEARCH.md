# Phase 6: Page Content - Research

**Researched:** 2026-11-24
**Domain:** Rich-text editing (Tiptap 3 on React 19 + Inertia SSR), HTML allow-list sanitizing, image upload/optimisation (sharp), SSRF-safe fetch, video embeds, AdonisJS 6 file access control
**Confidence:** HIGH on stack and codebase integration (verified against installed code and package tarballs); MEDIUM on Word paste and Infomaniak sharp install; LOW where tagged [ASSUMED]

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Carried forward (not re-asked)
- Editor class decided 2026-10-31 (RECONCILIATION C1): Tiptap-class WYSIWYG "better than TinyMCE", source mode for raw HTML and code blocks, allow-list sanitizer on save AND on render; no script, event handler or `javascript:` URL ever executes (PAGE-06, PAGE-08). Typed JSON blocks and revisions stay in v1.1.
- Phase 5.4: edit mode edits in place, no page switch; stay close to Moodle; the header is on every page.

#### Where the page is written
- **D-01:** Adding content opens a Moodle-style **type chooser** (« Ajouter une activité ou ressource »): a grid of cards (icon, name, one-line description) grouped as Ressources (Page, Fichier, Lien, Vidéo) and Activités (Devoir, Quiz), then « Ajouter ». Favourites, search and the store link are not built.
- **D-02:** Choosing **Page** opens a full creation form modelled on Moodle « Ajout Page »: Nom (required), Description (rich, same editor) with « Afficher la description sur la page de cours », Contenu de la page (the editor), collapsed sections **Disponibilité** (published, available from/until: the builder details panel fields) and **Achèvement** (manual / on view, existing `completionType`). Buttons « Enregistrer et revenir au cours », « Enregistrer et afficher », « Annuler ». Not kept: Apparence, Tags, « Envoyer une notification ». The form carries the site header like every page.
- **D-03:** Other types keep their current minimal form for now (Phases 7-8 rework them); the chooser only routes to it.
- **D-04:** Later edits of the **page body happen in place on `/courses/:id/learn`** when edit mode is on: the shown page turns into the editor. A « Paramètres » action on the page reopens the D-02 form (title, description, availability, completion).
- **D-05:** **Explicit « Enregistrer » button, no autosave** in v0.1. The owner accepts autosave only together with a way back to earlier versions, i.e. with revisions in v1.1. Safety nets in v0.1: editor undo/redo, « Annuler les modifications » (back to the last saved state, nothing saved), the leave guard on unsaved changes (same prompt pattern as the builder), conflict check with the existing `updatedAt` token.
- **D-06:** « Afficher la description sur la page de cours » shows the description under the content title in the course outline (`/courses/:id` « Cours » tab). It needs a stored flag; the learner outline still sends no description when the flag is off.

#### Allowed formatting (replaces the provisional allow-list of 2026-11-17)
- **D-07:** Text colour from a **theme palette only**: 5-6 named colours (e.g. Accent, Succès, Attention, Danger, Discret) stored as named classes, defined with theme tokens so they stay readable in light and dark mode. No free colour, no inline `color` in stored HTML.
- **D-08:** **Highlight** from the same palette (named classes).
- **D-09:** 3-4 **predefined callouts**: « À retenir », « Attention », « Exemple », « Conseil », inserted from the toolbar, theme colour and icon, readable in dark mode.
- **D-10:** Tools: headings, bold, italic, underline/strike, lists, links, tables (PAGE-02, PAGE-05), **text alignment**, **blockquote**, **horizontal rule**, code blocks. **No free font size** (heading levels keep the structure accessible).
- **D-11:** The sanitizer allows exactly what the editor produces: a short documented set of named classes via `allowedClasses` instead of free `class`; inline styles reduced to what the editor emits (alignment at most). The provisional style allow-list in `app/helpers/sanitize_html.ts` is replaced.

#### Images and videos
- **D-12:** Image **upload** from the editor, plus image **by URL copied to the server** at insertion: CSP `img-src` stays unchanged, no third-party tracking of learners, the image survives the source going away. Guards: size cap, image types only, no internal or private addresses (SSRF), timeout.
- **D-13:** Types JPG, PNG, WebP, GIF; **SVG excluded**. **Alt text required** at insertion, with an « Image décorative » checkbox (empty `alt`).
- **D-14:** **Size cap at two levels**, as in Moodle: platform setting (default 5 MB, admin settings screen from Phase 5.1) and a per-course setting in the course « Paramètres » that cannot exceed the platform cap. No per-activity level. The cap applies to the file sent, before optimisation. Owner: "the smaller the better".
- **D-15:** **Server optimisation**: resize to at most 2000 px on the long side, convert to WebP, strip metadata (EXIF, GPS). Adding `sharp` is accepted.
- **D-16:** Storage follows the Moodle pattern on our Phase 4 store: files outside the webroot, deduplicated by SHA-256, served through an access-checked route (like `files.download`). An image uploaded during editing is unattached until the page is saved; **unattached images are purged after 48 h by the nightly job** (same cron as `trash:purge`).
- **D-17:** **Videos** in pages: YouTube (`youtube-nocookie.com/embed`) and Vimeo (`player.vimeo.com/video/<id>?h=<hash>`) player embeds only; `frame-src` allows only those two hosts; any other URL becomes a plain link. The same conversion fixes the Vimeo case of the « Vidéo » content in `/learn` (folded todo).

#### Source mode and cleaning
- **D-18:** Saving HTML that contains disallowed parts **succeeds, cleans, and tells the teacher what was removed** (e.g. « 2 éléments retirés : script, attribut onerror »); the editor then shows the cleaned version. Sanitizing runs on save AND on render.
- **D-19:** **Code blocks with a language picker and syntax highlighting**; no script ends up in stored content (highlighting either rendered to plain spans or applied client-side outside the content).
- **D-20:** **Existing pages**: no bulk migration. The new allow-list applies at render at once; stored HTML is cleaned the next time the teacher saves. Free colours that cannot map to the palette are dropped.
- **D-21:** **Paste from Word / Google Docs** keeps structure (headings, lists, bold, links, tables) and drops fonts, sizes and colours.

#### Documentation
- **D-22:** Document in the **README first**, then `docs/` where needed: the two-level size cap, image optimisation (resize, WebP, metadata stripping), copy-from-URL, the 48 h orphan purge and its cron, the allowed formatting. The owner wants the media handling put forward as an LMS selling point.

### Claude's Discretion
- Local draft recovery in the browser (offer to restore after a crash) — nice to have, cheap; include if it stays small.
- Exact palette names and colours, callout icons, toolbar layout and order, chooser card copy (UI-SPEC settles them).
- How the form route is named and whether it is one Inertia page for create and settings.
- Tiptap extensions choice and the code highlighting library (research).

### Folded Todos
- `2026-11-17-rethink-html-handling-in-course-activities` — answered by D-07..D-11 and D-18..D-21.
- `2026-11-03-video-embeds-blocked-by-csp` — answered by D-17 for page embeds and the « Vidéo » content in `/learn`. Video file upload stays in Phase 7.

### Deferred Ideas (OUT OF SCOPE)
- Autosave with revisions / version history — v1.1 with EDITOR-V11-01.
- Chooser favourites, search, « Magasin » link — later, once there are more than 6 types.
- « Envoyer une notification de modification de contenu » — needs a notification system (Communication, Phase 2 roadmap).
- Apparence and Tags sections of the Moodle form.
- External / S3 storage, storage migration and space optimisation strategy, video file upload — Phase 7.
- Per-activity size cap (Moodle's third level).
- (Reviewed, not folded) `2026-10-20-course-creation-requests-with-save-and-publish-buttons`.

### UI-SPEC (approved 2026-11-24) — binding for the planner
`06-UI-SPEC.md` §S8 « Stored HTML contract » is the allow-list source of truth. Its « Claude's choices » 1-15 stand (routes, draft default, no « Contenu » in settings mode, palette keys `emphasis/info/success/warning/danger/subtle`, callout kinds `key/warning/example/tip`, Titre 2–4 only, no local draft recovery in v0.1, range 1–50 Mo for the platform cap — see Pitfall 4).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PAGE-01 | Teacher can create Page content with WYSIWYG editor | Tiptap 3 stack (§Standard Stack), chooser + page form routes (§Architecture, Pattern 6), lazy editor (Pattern 1) |
| PAGE-02 | Headings, bold, italic, lists, links | StarterKit 3 config (Pattern 2): heading levels [2,3,4] + h1/h5/h6 parse rules, Link `target/rel: null`, protocols |
| PAGE-03 | Image embedding (upload or URL) | Image pipeline (Pattern 4), staging table + pivot sync (Pattern 5), SSRF helper (Pattern 7) |
| PAGE-04 | Video embedding (YouTube/Vimeo) | `vimeoEmbedUrl` + custom `EdVideo` node (Pattern 8), CSP `frame-src` |
| PAGE-05 | Tables | `TableKit` with `resizable: false` + `renderHTML` override (Pattern 2, Pitfall 2) |
| PAGE-06 | Sanitized before save and render | `rich_html.ts` save/render profiles (Pattern 3) |
| PAGE-07 | Student can view rendered Page content | Render profile + server highlight + `.ed-content` CSS; draft visibility fix (Pitfall 1) |
| PAGE-08 | Source mode; allow-list on save and render; no script/handler/`javascript:` executes | Textarea source mode (UI-SPEC S6), removal report (Pattern 3), XSS functional + browser test (§Validation) |
</phase_requirements>

## Summary

The phase is buildable with Tiptap 3.35 (React 19 peer, `immediatelyRender: false` for SSR), sanitize-html 2.18.2 (already installed), sharp 0.35.5 (new, prebuilt binaries) and highlight.js 11 / lowlight 3 for code. No other runtime dependency is needed: SSRF protection is about 60 lines on `node:http(s)` with `net.BlockList`, the cleaning report is built with sanitize-html's own `onOpenTag` hook, and image type sniffing is sharp's `metadata().format`.

Four facts in the current code change the plan, and the UI-SPEC does not mention them:
1. `/learn` only loads **published** contents (`is_published = true` + `firstOrFail`). New pages are drafts by default, and « Enregistrer et afficher » and « Modifier la page » both go to `/learn?content={id}`, so they would 404.
2. `FilesController` makes files that no content references **admin-only**. A teacher could not preview an image uploaded before the first save, so a course-scoped staging table is needed.
3. Tiptap's default output **does not match the stored-HTML contract**: tables emit `style="min-width…"` and `<colgroup>`, links emit `target="_blank" rel="…"`, and « À gauche » emits `text-align: left`. Left as is, every save would report removals.
4. Multipart bodies are limited to **20 MB globally**, but the UI-SPEC S10 platform cap goes up to 50 Mo.

**Primary recommendation:**
- **Sanitizer:** one `app/helpers/rich_html.ts` module holds the allow-list, a `save` and a `render` profile, and the removal report. Both the save path and the render path call it.
- **Editor:** Tiptap with custom palette, highlight, callout and video extensions, lazy-loaded only for editors.
- **Images:** stored as WebP ContentFiles, referenced in HTML as `/courses/:id/images/:fileId`, attached to the page through the existing `content_content_files` pivot when the page is saved, so course duplication and access rules carry over. A new `course_image_uploads` staging row gives staff access before the save and drives the 48 h purge inside `trash:purge`.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| WYSIWYG editing, source mode, dialogs | Browser (lazy chunk) | — | contenteditable; must not run during SSR |
| Allow-list sanitizing + removal report | API (AdonisJS) | — | Trust boundary; on save AND on render (PAGE-06) |
| Code syntax highlighting (learner view) | API (render pass) | Browser (editor decorations only) | Server spans → SSR works, no learner JS; editor uses lowlight decorations that are never serialized |
| Image optimisation (resize/WebP/strip) | API (sharp) | — | Untrusted bytes; CPU-bound, server-only |
| Copy-from-URL fetch | API | — | SSRF guard must sit where the network egress is |
| Image serving + access check | API | Storage (disk outside webroot) | Same rules as `files.download` |
| Orphan purge | CLI (`trash:purge` cron) | Database | Nightly, no request path |
| Size caps | Database (`app_settings`, `courses`) | API (validation) | Two-level setting, enforced server-side; client check is UX only |
| Embeds | Browser (iframe) | API (URL → embed conversion in sanitizer) + CSP | Host allow-list enforced twice: sanitizer + `frame-src` |



## Project Constraints (from CLAUDE.md)

- Package manager **bun** (`bun add`), fallback pnpm, npm last. **But** production runs `npm i` (memory: Infomaniak build command), so `package-lock.json` must be regenerated too (`npm i --package-lock-only`) — see Pitfall 6.
- Tests: `node ace test` (never `bun test`, which bypasses `.env.test`). Suites: unit (2 s timeout), functional (30 s), browser (60 s).
- Single-line conventional commits, no Co-Authored-By.
- Migrations reversible, must run on PostgreSQL, MySQL/MariaDB and SQLite; `jsonColumn()` for JSON, `booleanColumn` for booleans; no `.alter()` on SQLite (table rebuild cascades deletes — see `1791898473129_widen_users_pii_columns.ts`).
- `check:debt` forbids in `app/controllers`: `hasAnyRole(`, `hasRole(`, `hasPermission(`, `isInstructor(`, `.roles.some(`, `request.only/input/all(`; forbids `from('course_contents'|'course_modules')` and `.pojo<` anywhere in `app` except trash services or lines tagged `trash-ok`. Authorization goes through `CoursePolicy` via bouncer; input through VineJS validators.
- Security: rate limiting via `@adonisjs/limiter` on sensitive endpoints (add one for upload/import), audit via `AuditService.logFromContext`, CSP via `config/shield.ts`.
- Accessibility: jsx-a11y lint; new pages pass axe critical/serious.
- GDPR: new personal data fields go to `AccountController.exportData` + anonymization. **Recommendation:** the staging table stores no user id, so nothing new is personal data. [VERIFIED: codebase — the access rule is course-based (`viewAsStaff`), so no uploader id is needed]
- PWA/SSR: browser-API components return `null`/fallback on the server.
- Demo data: extend `course_content_seeder.ts`, do not add a seeder; register in `index_seeder.ts` only if new.
- Owner memory: header on every page; skills in `.claude/skills/` (`wcag-compliance-checker`, `design-to-code-react`) are available for a11y checks.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@tiptap/react` | 3.35.0 | React bindings (`useEditor`, `EditorContent`) | peer `react ^17‖^18‖^19` [VERIFIED: npm registry `npm view` peerDependencies] |
| `@tiptap/core`, `@tiptap/pm` | 3.35.0 | Peer deps of every extension; install explicitly | [VERIFIED: npm peerDependencies] |
| `@tiptap/starter-kit` | 3.35.0 | Bold, Italic, Strike, **Underline**, Code, CodeBlock, Heading, Paragraph, lists (+ListKeymap), Blockquote, HardBreak, HorizontalRule, **Link**, Dropcursor, Gapcursor, **UndoRedo**, **TrailingNode** | [VERIFIED: tarball `dist/index.js`] |
| `@tiptap/extension-table` | 3.35.0 | `TableKit` (table/row/header/cell) | [VERIFIED: tarball exports `./kit`, `./row`, `./cell`] |
| `@tiptap/extension-text-align` | 3.35.0 | `style="text-align: …"` on p/h | Emits exactly the contract's only style [VERIFIED: tarball renderHTML] |
| `@tiptap/extension-image` | 3.35.0 | `img[src alt width height]` | `allowBase64: false` default [VERIFIED: tarball] |
| `@tiptap/extension-code-block-lowlight` | 3.35.0 | Code block with `language-*` class; highlighting via `Decoration.inline` (never serialized) | [VERIFIED: tarball line 33 `Decoration.inline`] peers `highlight.js ^11`, `lowlight ^2‖^3` |
| `@tiptap/extensions` | 3.35.0 | `Placeholder` (CSS placeholder) | Comes with StarterKit; import Placeholder from it |
| `lowlight` | 3.3.0 | hast highlighter for the editor | [VERIFIED: npm] |
| `highlight.js` | 11.12.0 | Grammars (editor via lowlight) + **server-side** `hljs.highlight()` for learner render | Same `hljs-*` class names in editor and render [VERIFIED: npm] |
| `sharp` | 0.35.5 | Decode, auto-orient, resize, WebP, strip metadata | Node ≥ 20.9; prebuilt linux-x64 glibc ≥ 2.28 / musl ≥ 1.2.5 [CITED: sharp.pixelplumbing.com/install] |
| `sanitize-html` | 2.18.2 (installed) | Allow-list sanitizer; `allowedClasses` (wildcard + regex), `exclusiveFilter` returning `'excludeTag'`, `onOpenTag` hook, `allowedIframeHostnames`, `allowProtocolRelative` | [VERIFIED: installed README + runtime check] |

### Do NOT install
| Package | Why not |
|---|---|
| `@tiptap/extension-highlight` | Multicolor mode stores `data-color` + inline `background-color` → violates D-07/D-08. Write a 25-line palette mark. [ASSUMED: v3 behaviour from training; the decision holds either way, since a custom mark is needed for class output] |
| `@tiptap/extension-text-style` / `color` | Inline `style="color"` |
| `@tiptap/extension-youtube` | YouTube only, emits width/height and other attributes; a custom node covers both hosts |
| `@tiptap/html` | Server build needs `happy-dom` peer [VERIFIED: tarball package.json]; not needed |
| `shiki` | Inline-style themes, heavy engine; incompatible with the class-only contract |
| `file-type`, `ipaddr.js`, `request-filtering-agent` | sharp `metadata().format` sniffs magic bytes; `net.BlockList` handles CIDR incl. IPv4-mapped IPv6 [VERIFIED: local Node 24 run]. `file-type`/`ipaddr.js` exist only transitively — never import transitive deps |
| `@tailwindcss/typography` | UI-SPEC replaces `prose` with hand-written `.ed-content` |

**Installation:**
```bash
bun add @tiptap/react@3.35.0 @tiptap/core@3.35.0 @tiptap/pm@3.35.0 @tiptap/starter-kit@3.35.0 \
  @tiptap/extension-table@3.35.0 @tiptap/extension-text-align@3.35.0 @tiptap/extension-image@3.35.0 \
  @tiptap/extension-code-block-lowlight@3.35.0 @tiptap/extensions@3.35.0 lowlight@3.3.0 highlight.js@11.12.0 sharp@0.35.5
npm i --package-lock-only   # Infomaniak builds with npm: keep package-lock.json in sync
```
Pin all `@tiptap/*` to the same exact version (they peer-depend on exact `3.35.0`).

## Package Legitimacy Audit

slopcheck could not be installed in this session (the install was denied by the environment). Per protocol, **every package is tagged [ASSUMED]**. The planner gates the install behind one `checkpoint:human-verify` task. The facts below were verified with `npm view`.

| Package | Registry | Age | Source Repo | Install scripts | slopcheck | Disposition |
|---------|----------|-----|-------------|-----------------|-----------|-------------|
| @tiptap/react | npm | since 2021-02 | github.com/ueberdosis/tiptap | none | unavailable | [ASSUMED] approve after human check |
| @tiptap/starter-kit (+ core, pm, extension-*, extensions) | npm | since 2020-11 | github.com/ueberdosis/tiptap | none | unavailable | [ASSUMED] |
| lowlight | npm | since 2016-01 | github.com/wooorm/lowlight | none | unavailable | [ASSUMED] |
| highlight.js | npm | since 2011-07 | github.com/highlightjs/highlight.js | none | unavailable | [ASSUMED] |
| sharp | npm | since 2013-08 | github.com/lovell/sharp | no `install`/`postinstall` in 0.35.5 (binaries via `@img/*` optionalDependencies) | unavailable | [ASSUMED] |

**Packages removed due to [SLOP]:** none (not run). **Flagged [SUS]:** none (not run).

## Architecture Patterns

### System Architecture Diagram

```
Teacher (edit mode)                                           Learner
   │                                                             │
   ├─ S1 chooser ─► GET /courses/:id/pages/create ─► page_form   │
   │                 (CoursePolicy.edit)                         │
   │   Editor (lazy chunk, client-only) ──────────────┐          │
   │     ├─ image file ─► POST /courses/:id/images ───┤          │
   │     ├─ image URL  ─► POST /courses/:id/images/import        │
   │     │       └─ SSRF guard → stream ≤ cap → tmp file         │
   │     │   both ─► sharp: sniff format → autoOrient → ≤2000px → WebP (no metadata)
   │     │          ─► FileStorageService (SHA-256 dedup) ─► content_files
   │     │          ─► course_image_uploads (staging, course-scoped, created_at)
   │     │          ◄─ { fileId, url:/courses/:id/images/:fileId, width, height, size }
   │     └─ Enregistrer ─► POST page form │ PUT /contents/:id (JSON, updatedAt)
   │                         │
   │                         ▼
   │          rich_html.sanitize(html, 'save') ─► { html, removed[] }
   │          images: keep only ids staged for / attached in this course
   │          pivot sync content_content_files (attach new, detach removed)
   │          store course_contents.content ─► response {html, removed, updatedAt}
   │                                                             │
   │                         GET /courses/:id/learn?content= ◄───┘
   │                         rich_html.sanitize(stored,'render')
   │                           + hljs spans on <pre><code class=language-*>
   │                           + render-only attrs (lazy, tabindex, .ed-table wrapper)
   │                         ─► learn.tsx  <div class="ed-content" dangerouslySetInnerHTML>
   │                                  img ─► GET /courses/:id/images/:fileId (access check)
   │                                  iframe ─► youtube-nocookie / player.vimeo.com (CSP frame-src)
   │
Nightly cron: node ace trash:purge ─► trash purge ─► orphan image purge
   (content_files with no pivot row AND staging rows all older than 48 h) ─► commit ─► unlink blobs
```

### Recommended Project Structure
```
app/helpers/rich_html.ts            # THE allow-list: sanitize(html, profile) → { html, removed }, render(), labels
app/helpers/video_embed.ts          # youtube/vimeo URL → embed URL (shared server + client; or keep in inertia/lib/safe_url.ts and import it on the server)
app/helpers/safe_fetch.ts           # SSRF-safe GET → tmp file
app/services/page_image_service.ts  # sharp pipeline + store + staging row
app/services/image_purge_service.ts # 48 h orphan purge (called from commands/trash_purge.ts)
app/controllers/page_contents_controller.ts   # create/settings form, store, update settings (keeps course_contents_controller from growing)
app/controllers/page_images_controller.ts     # upload, import, show
app/validators/page_content.ts
inertia/components/editor/           # rich-editor.tsx (default export, lazy), toolbar.tsx, extensions/*.ts, dialogs/*.tsx, source-mode.tsx
inertia/pages/courses/contents/page_form.tsx
inertia/lib/unsaved_guard.ts         # useUnsavedGuard(dirty) — builder pattern, new prompt
database/migrations/…_add_page_content_settings.ts  (several small ones are fine)
```

### Pattern 1: Lazy, client-only editor (SSR safe, learner bundle unchanged)
**What:** `learn.tsx` is the learner bundle. Load the editor through `React.lazy` only when `editMode && canEdit && contentType === 'page'`, with the UI-SPEC Skeleton as the fallback. Also pass `immediatelyRender: false` to `useEditor`.
**Why:** the Tiptap docs require `immediatelyRender: false` under SSR [CITED: tiptap.dev/docs/editor/getting-started/install/react]. With `React.lazy` + `Suspense`, SSR renders the fallback, so there is no hydration mismatch and learners never download ProseMirror. [ASSUMED: Inertia SSR renders the Suspense fallback for a lazy component that was never preloaded. Verify with `bun run build` + an SSR page load]
```tsx
const RichEditor = lazy(() => import('~/components/editor/rich-editor'))
// …
<Suspense fallback={<EditorSkeleton />}>{showEditor && <RichEditor … />}</Suspense>
```

### Pattern 2: Extension set that emits exactly the contract
```ts
// Source: tarball inspection of @tiptap/* 3.35.0 (renderHTML/parseHTML read directly)
StarterKit.configure({
  heading: false,            // replaced by EdHeading below
  codeBlock: false,          // replaced by CodeBlockLowlight
  code: {},                  // inline code allowed
  link: { openOnClick: false, autolink: true, protocols: [],   // http/https/mailto handled by isAllowedUri
          HTMLAttributes: { target: null, rel: null },          // default is target=_blank rel=… → would be reported as removed
          isAllowedUri: (url) => isSafeLink(url) || /^mailto:/i.test(url) },
})
const EdHeading = Heading.extend({
  parseHTML: () => [ { tag: 'h1', attrs: { level: 2 } }, { tag: 'h2', attrs: { level: 2 } },
    { tag: 'h3', attrs: { level: 3 } }, { tag: 'h4', attrs: { level: 4 } },
    { tag: 'h5', attrs: { level: 4 } }, { tag: 'h6', attrs: { level: 4 } } ],
  addKeyboardShortcuts: () => ({}),        // drops Mod-Alt-1..6 (UI-SPEC: no Ctrl+Alt, AltGr on AZERTY)
}).configure({ levels: [2, 3, 4] })
CodeBlockLowlight.extend({ addKeyboardShortcuts() { const { 'Mod-Alt-c': _, ...rest } = this.parent?.() ?? {}; return rest } })
  .configure({ lowlight, defaultLanguage: null, languageClassPrefix: 'language-' })
TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right'] })
//   toolbar « À gauche » calls unsetTextAlign(), never setTextAlign('left') (contract: center|right only)
TableKit.configure({ table: { resizable: false } })
//   + Table.extend({ renderHTML: () => ['table', ['tbody', 0]] })  — default emits style="min-width" + <colgroup>
Image.extend({ parseHTML: () => [{ tag: 'img[src^="/courses/"]' }] })   // remote/pasted <img> dropped (UI-SPEC S5 Paste)
     .configure({ inline: false, allowBase64: false })
// Custom (each ~20–40 lines, Mark.create / Node.create):
EdColor  mark  <span class="ed-color-{key}">   attr key ∈ 6, parseHTML: span[class] with getAttrs matching /\bed-color-(\w+)\b/
EdMark   mark  <mark class="ed-mark-{key}">
EdCallout node <div class="ed-callout ed-callout-{kind}" role="note" aria-label="{Nom}">, content '(paragraph|bulletList|orderedList)+', defining
EdVideo  node  atom: <div class="ed-video"><iframe src title allowfullscreen></iframe></div>, parse only if src matches embed regex; NodeView with click overlay
Placeholder.configure({ placeholder: 'Commencez à rédiger la page…' })
```
Paste (D-21): the schema already drops unknown marks and styles, because ProseMirror keeps only what parse rules match. Google Docs `<b style="font-weight:normal" id="docs-internal-guid…">` is handled by Bold's parse rules. [ASSUMED: from training; covered by a browser paste test.] Word desktop lists arrive as `<p class=MsoListParagraph>` with `mso-list` styles and become paragraphs with a bullet glyph. [ASSUMED] See Open Question 3. Pasted or dropped image **files** are caught with `editorProps.handlePaste`/`handleDrop`, which open the S7 dialog. No file-handler extension is needed.

### Pattern 3: One allow-list, two profiles, removal report
**What:** `rich_html.ts` exports `sanitizeRich(html, profile: 'page' | 'description', mode: 'save' | 'render')`, which returns `{ html, removed: RemovalLabel[] }`. Save and render share the same option object; render only adds `transformTags` for the render-only attributes and a post-pass.

**Key options** (build the list from scratch: no spread of `sanitizeHtml.defaults`, which the current code does):
- `allowedTags`: exactly the S8 list. Profile `description` drops `img`, `iframe`, `table*`, `pre`, `div`, `hr`.
- `allowedClasses`: `span: [/^ed-color-(emphasis|info|success|warning|danger|subtle)$/]`, `mark: [/^ed-mark-(…)$/]`, `div: ['ed-callout', /^ed-callout-(key|warning|example|tip)$/, 'ed-video']`, `code: [/^language-(plaintext|html|css|javascript|typescript|json|python|java|c|cpp|csharp|php|sql|bash|yaml|markdown)$/]`. [VERIFIED: README supports regex in allowedClasses]
- `allowedAttributes`: per the S8 table. `allowedStyles: { p|h2|h3|h4: { 'text-align': [/^(center|right)$/] } }`.
- `allowedSchemes: ['http','https','mailto']`, `allowedSchemesByTag: { img: [] }`, `allowProtocolRelative: false` (the default `true` lets `//evil.example` through) [VERIFIED: runtime check].
- `allowedIframeHostnames: ['www.youtube-nocookie.com', 'player.vimeo.com']`, `allowIframeRelativeUrls: false`. The host check alone is not enough, so `exclusiveFilter` removes any iframe whose `src` fails the exact embed regex.
- `exclusiveFilter(frame)`:
  - `img` whose `src` does not match `^/courses/\d+/images/\d+$` → `true` (remove);
  - `div` without an allowed class → `'excludeTag'` (unwrap, keep the content) [VERIFIED: runtime check];
  - `span`/`mark` without an allowed class → `'excludeTag'`;
  - `div.ed-video` whose iframe was stripped (empty `frame.mediaChildren`) → `true`, so learners never see an empty 16:9 box;
  - `div.ed-callout` whose `aria-label` is not one of the 4 names → the label is fixed in `transformTags` from the kind.
- `transformTags`: `h1→h2`, `h5/h6→h4`. In render mode only: add `loading="lazy"` to `img` and `iframe`, `referrerpolicy` + `allow` to `iframe`, `tabindex="0"` to `pre`. The `.ed-table` wrapper is a string post-pass on the sanitized output (`<table>` → `<div class="ed-table" tabindex="0" role="region" aria-label="Tableau"><table>`). This is safe because sanitize-html escapes `<` inside attribute values [VERIFIED: runtime: `title="a&lt;b&gt;"`].

**Removal report:** `onOpenTag(tagName, attribs)` fires for **every input tag with its raw attributes**, `script` included [VERIFIED: runtime check]. Build an inventory from it: a multiset of tag names (normalized through the h1→h2 map), `on*` attribute names, `href`/`src` schemes (`javascript:`, `data:`), style properties, classes and iframe hosts. Run the sanitizer a second time on the output with the same hook, which costs one extra parse, about 1 ms for a page. Report the multiset difference as labels (`balise script`, `attribut onerror`, `lien javascript:`, `style color`, `classe foo`, `vidéo non autorisée (host)`), plus `image non autorisée` for the image-ownership filter. The diff approach means the report never duplicates the allow-list rules. The UI caps the list at 5 labels and adds « et k autre(s) ».

**Server-side highlighting (render only):** after sanitizing, replace `<pre tabindex="0"><code class="language-(\w+)">([^<]*)</code></pre>`. The `[^<]*` means only text-only blocks are highlighted. Decode the 5 entities, then call `hljs.highlight(text, { language, ignoreIllegals: true }).value`. highlight.js escapes its output, and the result is never stored. Use `highlight.js/lib/core` and register the 15 grammars (HTML = `xml`, which has the alias `html` [ASSUMED]). Map the S8 token colours onto the `hljs-*` classes in `app.css`. Stored HTML never contains `hljs-*`, so those classes stay **out** of the stored allow-list. If a teacher pastes them, the `span` is unwrapped. This narrows UI-SPEC S8 « the highlighter token classes join the allow-list »: they are render-only.

### Pattern 4: Image pipeline (sharp)
```ts
// Source: sharp docs api-constructor / api-output (fetched 2026-11-24)
const sharp = (await import('sharp')).default        // lazy: a broken binary fails the upload, not app boot
const img = sharp(tmpPath, { limitInputPixels: 40_000_000, animated: true, failOn: 'error', autoOrient: true })
const meta = await img.metadata()
if (!['jpeg', 'png', 'webp', 'gif'].includes(meta.format ?? '')) throw unreadableOrSvg(meta.format) // prebuilt sharp decodes SVG: this IS the D-13 guard
if ((meta.pages ?? 1) > 300) throw tooManyFrames()   // [ASSUMED] limitInputPixels semantics on animated input not verified: cap frames explicitly
await img.resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
  .webp({ quality: 80, effort: 4 })                  // loop/delay preserved for animated GIF
  .toFile(outPath)                                   // metadata (EXIF/GPS/ICC) stripped by default
```
- "By default all metadata will be removed, which includes EXIF-based orientation" [CITED: sharp api-output], hence `autoOrient: true` (or `.rotate()`); without it, phone photos come out sideways.
- The default `limitInputPixels` is 268 402 689 [CITED: sharp api-constructor]. Lower it to about 40 MP to guard against decompression bombs.
- **Size cap before decode:** `request.file('image', { size: \`${capMb}mb\`, extnames: ['jpg','jpeg','png','webp','gif'] })` then `file.isValid`. The bodyparser has already streamed the file to tmp, bounded by the global multipart `limit`. Copy-from-URL enforces the cap while streaming (Pattern 7).
- **Storage:** `FileStorageService.store()` takes a `MultipartFile` and uses `file.move`, `file.extname` and `file.size`. Add `storeLocalFile(path, extname)` and route both through one shared private method. Record the pivot `filename` as the client name with a `.webp` extension and `mime_type: 'image/webp'`.
- Return `{ fileId, url, width, height, size }`. Store `width`/`height` on the `<img>` (S8: no layout shift).
- **Client upload uses `XMLHttpRequest`, not `sendJson`.** `fetch` has no upload progress events, and UI-SPEC S7 shows « Envoi en cours… {n} % », so use `xhr.upload.onprogress`. XHR cannot set `redirect: 'manual'`, so detect Shield's CSRF 302 by checking that `xhr.responseURL` matches the request URL and that the response content type is JSON; anything else is a session error. Send the same `X-XSRF-TOKEN` header (`xsrfToken()` from `builder_save_queue.ts`). The URL import can use `sendJson`, because it has no byte progress (« Import en cours… »).
- Throttle uploads and imports with a `limiter.define('page_images', …)` per user, e.g. 30/min [ASSUMED value]. Audit each upload and import with `AuditService.logFromContext`.

### Pattern 5: Image ownership, attachment and purge
- **New table `course_image_uploads`:** `course_id` (FK courses, CASCADE), `content_file_id` (FK content_files, CASCADE), `created_at`, with `primary(course_id, content_file_id)`. Re-uploading touches `created_at`. There is no user column, so no GDPR impact.
- **Serving route:** `GET /courses/:id/images/:fileId`. It allows the request when:
  - (a) the file is attached (pivot) to a content of course `:id` and the existing `FilesController` rules pass for that content (staff, or an enrolled learner when the content and its ancestors are available); or
  - (b) the user passes `viewAsStaff` on course `:id` and a staging row exists for (`:id`, fileId).

  Factor the access logic out of `FilesController.authorizedFilename` into a shared service rather than copying it. Respond with `response.download(path)`, `Content-Type: image/webp`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, max-age=86400`.
- **Attach on save (both the form and the in-place PUT):** take the image ids from the sanitized HTML, keeping only those staged for, or already attached in, **this course**. Also require that the `:id` in `/courses/:id/images/:fileId` equals the current course. Remove any other `<img>` and report it as « image non autorisée ». Without this, a teacher could type another course's file id in source mode and the pivot would grant access (IDOR). Then sync the content's pivot: attach the new ids, detach the ids that are gone. Pages carry no other attachments, so this is safe; say so in a comment.
- **Course duplication works unchanged.** `course_bulk_actions_controller.ts:177-190` copies the pivot rows, and `duplicate` copies **within the same course** [VERIFIED: l.386-410], so the copied `/courses/{id}/images/{fileId}` URLs stay valid. If a cross-course copy is added later, it must rewrite `/courses/{old}/images/` to the new id (one `replaceAll`).
- **Detach re-stages:** when the pivot sync detaches an id, upsert the staging row (course, file) with `created_at = now`. Otherwise an image that was attached, had its staging row cleaned up, and was then removed from the page would have neither a pivot nor a staging row, and would never be purged. Re-staging also lets « Ctrl+Z, then save again » within 48 h pass the ownership check. Test: upload, attach, wait more than 48 h (housekeeping), detach, wait more than 48 h, expect the file purged.
- **Purge:** `ImagePurgeService.purgeOrphans(now)` deletes `content_files` rows that have no pivot row and at least one staging row, where every staging row is older than 48 h. It then deletes staging rows older than 48 h whose file is attached (housekeeping). Blobs are removed after commit with `TrashPurgeService.removeBlobs`. Call it at the end of `commands/trash_purge.ts`, so the existing Infomaniak cron line covers it (D-16) and no deployment change is needed. Support `--dry-run`.
- **Race to note:** `TrashPurgeService.forceDelete` deletes unreferenced files of the purged contents. It must also skip files with a staging row younger than 48 h (one `whereNotExists`), or a re-upload of the same bytes in the meantime loses its blob.

### Pattern 6: Page form + in-place save + EDITPAGE-03
- **Routes (UI-SPEC choice 1):**
  - `GET /courses/:id/pages/create?section=` and `GET /courses/:id/contents/:contentId/settings` → Inertia `courses/contents/page_form`;
  - `POST /courses/:id/pages` (create);
  - `PUT /courses/:id/contents/:contentId/settings` (settings).

  All go through `CoursePolicy.edit`. Create reuses the locking and order logic of `createContent`: extract it into `CourseStructureService` instead of duplicating it.
- **Body save on `/learn`:** extend the existing JSON `PUT /contents/:contentId` (`updateContent`). When `content` is present on a page, sanitize it with the report, run the attach sync, and return `{ item, html, removed }`. Also sanitize `description` (description profile) on **every** write path: `createContent`, `updateContent` (the builder details panel writes it), the form, and the module description if it becomes rich (it does not in this phase).
- **Conflict:** the existing `updatedAt` token is compared with `sameSecond`, so two saves within the same second are not detected. This is acceptable; note it as a limit.
- **EDITPAGE-03 amendment:**
  - `editModeValidator` gains an optional `contentId` (positive int).
  - `EditModeController.update`: when `enabled && from === 'learn' && contentId` is a **page of this course** (scoped query), redirect to `courses.learn` with `?content=`. Otherwise keep the redirect to `courses.show`.
  - `EditModeSwitch` sends `contentId` from `usePage().props.currentContent` when the component is `courses/learn`.
  - Amend the REQUIREMENTS.md EDITPAGE-03 text.
  - `tests/browser/header.spec.ts` l.247-254 uses a course with one section and **no content** [VERIFIED: l.184-193], so it keeps passing. Add a new test where a page is shown: the URL stays and the toolbar appears.
- **Leave guard:** `useUnsavedGuard(dirty)` copies the `useSaveQueue` effect (`beforeunload` + `router.on('before')`, including the `/edit-mode` POST and prefetch exemptions) with the new prompt « Vous avez des modifications non enregistrées. Quitter sans enregistrer ? ». The in-place save goes through `fetch` (`sendJson`), not an Inertia visit, so a save never trips the guard.

### Pattern 7: SSRF-safe fetch (copy-from-URL), no dependency
```ts
// Source: verified locally on Node 24 — http.get calls `lookup` with {all:true}; IP-literal hosts skip lookup entirely
import { BlockList, isIP } from 'node:net'; import { lookup as dnsLookup } from 'node:dns'
const blocked = new BlockList()
for (const [net, p] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],
  ['172.16.0.0',12],['192.0.0.0',24],['192.168.0.0',16],['198.18.0.0',15],['224.0.0.0',4],['240.0.0.0',4]] as const)
  blocked.addSubnet(net, p, 'ipv4')
for (const [net, p] of [['::',128],['::1',128],['fc00::',7],['fe80::',10],['ff00::',8],['64:ff9b::',96],['2002::',16]] as const)
  blocked.addSubnet(net, p, 'ipv6')                    // IPv4-mapped ::ffff:a.b.c.d is matched against v4 rules automatically [VERIFIED]
const isBlocked = (ip: string) => blocked.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4')
const guardedLookup = (host, opts, cb) => dnsLookup(host, { ...opts, all: true }, (err, addrs) => {
  if (err) return cb(err)
  if (addrs.some((a) => isBlocked(a.address))) return cb(Object.assign(new Error('blocked'), { code: 'E_SSRF' }))
  opts.all ? cb(null, addrs) : cb(null, addrs[0].address, addrs[0].family)
})
// safeFetchToFile(url, { maxBytes, timeoutMs = 10_000, maxRedirects = 3, lookup = guardedLookup }):
//  1. new URL(url): protocol http|https only; no credentials; port 80/443 only [recommendation]
//  2. host = url.hostname.replace(/^\[|\]$/g, ''); if isIP(host) && isBlocked(host) → E_SSRF (literals never hit lookup)
//  3. (url.protocol === 'https:' ? https : http).get(url, { lookup, timeout, headers: { accept: 'image/*', 'user-agent': 'Edonis-LMS' } })
//  4. 3xx → resolve Location against url, repeat 1–3 (max 3); non-2xx → E_HTTP {status}
//  5. content-length > maxBytes → E_TOO_LARGE before reading; stream with a byte counter, destroy at maxBytes
//  6. AbortSignal.timeout(total) for the whole transfer; write to app tmp dir; caller runs Pattern 4 (sharp sniffs the type, header ignored)
```
`lookup` is injectable so functional tests can run a local HTTP server (which the real guard blocks) and still exercise the redirect, size and timeout paths. One test covers the real guard against `127.0.0.1`, `[::ffff:127.0.0.1]`, `http://2130706433/` (the WHATWG URL parser normalizes it to `127.0.0.1` [VERIFIED]) and a redirect to `169.254.169.254`.

### Pattern 8: Video URLs
- Extend `inertia/lib/safe_url.ts` with `vimeoEmbedUrl()` and `videoEmbed(url) → { provider, src } | null`. Import it on the server too (pure TS; check that the import path resolves from `app/`, otherwise move it to a shared helper).
- Accepted inputs:
  - `vimeo.com/{id}`, `vimeo.com/{id}/{hash}`, `player.vimeo.com/video/{id}[?h={hash}]`;
  - hosts compared exactly (`vimeo.com`, `www.vimeo.com`, `player.vimeo.com`), as for YouTube.
- Output: `https://player.vimeo.com/video/{id}` plus `?h={hash}`. The hash is required for unlisted videos (a missing hash gives a 404) [CITED: help.vimeo.com via search; MEDIUM].
- Recommend appending `dnt=1` at **render** time. Vimeo says it stops new cookies being set during the view [CITED: help.vimeo.com, MEDIUM]. This matches the youtube-nocookie choice.
- Allowed stored `src` regex: `^https://www\.youtube-nocookie\.com/embed/[\w-]{11}$|^https://player\.vimeo\.com/video/\d+(\?h=[0-9a-f]+)?$`.
- `config/shield.ts`: `frameSrc: ['https://www.youtube-nocookie.com', 'https://player.vimeo.com']`.
- `learn.tsx` « Vidéo » content: use `videoEmbed()`; when it returns null, show the UI-SPEC card. Never use a raw `<video src={externalUrl}>`.

### Anti-Patterns to Avoid
- Spreading `sanitizeHtml.defaults` (the current code): it brings tags and attributes outside the contract.
- Storing highlight spans: this bloats `content` (see Pitfall 5) and widens the allow-list.
- Serving images through `/files/:id/download`: it is an `attachment` disposition, staging uploads are admin-only there, and it has no image caching.
- Putting the editor in the learner bundle, or creating it with `immediatelyRender: true` under SSR.
- Placeholder rewriting à la Moodle `@@PLUGINFILE@@`: not needed, because image URLs are stable (immutable content-addressed rows) and access is enforced at serve time.
- Trusting `Content-Type` or the file extension of an upload or remote fetch: use sharp's sniffed `format`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| HTML sanitizing | regex stripping | sanitize-html 2.18 (installed) | parser edge cases, entity tricks |
| Image decode/resize/strip | anything | sharp | decompression bombs, EXIF orientation, animated GIF |
| Image type detection | extension/MIME checks | `sharp().metadata().format` | magic bytes; also rejects SVG decode path |
| CIDR matching incl. IPv4-mapped v6 | string prefix tests | `net.BlockList` | verified mapping behaviour |
| Editor schema/paste | contenteditable + execCommand | Tiptap/ProseMirror | paste normalization, undo, tables |
| Syntax highlighting | tokenizers | highlight.js core + 15 grammars | escaping is built in |
| Leave guard / JSON save | new fetch wrapper | `sendJson` + the `useSaveQueue` effect pattern | CSRF redirect, 409/422 handling already solved |

**Key insight:** every custom piece in this phase is glue: the palette, callout and video extensions, the report diff, and the SSRF lookup. The risky parsing (HTML, images, URLs, DNS) stays in the platform or in mature libraries.

## Runtime State Inventory

The phase replaces the sanitizer and changes how content is stored, so legacy state matters:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `course_contents.content` (pages) saved under the 2026-11-17 provisional allow-list: inline colours, `font-size`, `class`-less `<img src="/uploads/…">`, etc. | No migration (D-20). The render profile cleans on display; the first save cleans the stored HTML. Legacy `<img>` pointing outside `/courses/:id/images/` will **disappear** at render: tell the owner (Open Question 2) |
| Stored data | `course_contents.description` is plain text for all types | Render as sanitized HTML in S9 and in the `/learn` header: plain text survives except newlines. See Open Question 1 |
| Live service config | Infomaniak cron runs `node ace trash:purge` nightly (5.2 UAT still pending) | The orphan purge rides on it; no change if the purge is called from that command |
| OS-registered state | None — verified: there are no scheduler registrations in the repo; the cron lives in the Infomaniak panel | none |
| Secrets/env vars | None new. `CONTENT_STORAGE_PATH` is reused | none |
| Build artifacts | `package-lock.json` and `bun.lock` both exist; prod uses `npm i` | Regenerate `package-lock.json` after `bun add` (Pitfall 6) |

## Common Pitfalls

### Pitfall 1: Draft pages unreachable on `/learn`
**What goes wrong:** « Enregistrer et afficher », « Modifier la page » and the in-place editor all 404 on a new page.
**Why:** `CourseContentsController.learn` uses `.where('is_published', true)` in the outline preload and in the `?content=` lookup (`firstOrFail`). New pages are drafts (UI-SPEC choice 2).
**How to avoid:** when `CoursePolicy.edit` (or `viewAsStaff`) allows, load the `?content=` row without the published filter and pass `isPublished` so the header can show « Brouillon ». The sidebar can stay published-only (minimum change), but « Contenu précédent / suivant » must cope with a current content that is missing from the list. Add functional tests for both: the learner gets a 404 on a draft, the editor gets 200.
**Warning signs:** a browser test of « Enregistrer et afficher » lands on the 404 page.

### Pitfall 2: Editor output fails its own sanitizer
**What goes wrong:** every save shows « Contenu nettoyé » with `style min-width`, `balise colgroup`, `attribut target`, `style text-align` (left).
**Why:** Tiptap 3.35 defaults [VERIFIED: tarballs]:
- Table `renderHTML` emits `style="min-width: …"` and a `<colgroup>`;
- Link defaults `target: "_blank", rel: "noopener noreferrer nofollow"`;
- TextAlign renders `left` when it is set explicitly.

**How to avoid:** apply the Pattern 2 overrides. Add a **contract fixture test**: a browser test sets one HTML fixture containing every S8 element into the editor, reads `editor.getHTML()`, posts it, and asserts `removed.length === 0` and `html === getHTML()` (round trip). Plus a unit test: the fixture passes `sanitizeRich(…, 'save')` unchanged.

### Pitfall 3: Image IDOR through source mode
**What goes wrong:** a teacher writes `<img src="/courses/1/images/42">` (another course's file) in source mode. The save attaches it to their page, and the pivot then lets them, and their learners, read it.
**How to avoid:** Pattern 5: attach only ids staged for, or attached in, this course; strip and report the rest. Add a functional test.

### Pitfall 4: 20 MB multipart limit vs 1–50 Mo cap
**What goes wrong:** with the admin cap above 20 Mo, uploads between 20 Mo and the cap fail in the bodyparser with a 413 and the S7 « Upload failed » copy, not the « Too large » copy.
**How to avoid:** **Recommended: limit the platform range to 1–20 Mo** (UI-SPEC S10 amendment, and the owner wants small anyway). The alternative is `processManually` for the upload route with a per-request limit, which is more code. Also handle a 413 response in the dialog as « Image trop lourde ». The Infomaniak proxy body limit is unknown [ASSUMED]; check it on the demo with a 15 MB file.

### Pitfall 5: MySQL `TEXT` caps `content` at 64 KB
**What goes wrong:** a long page (big tables) fails on MariaDB in production: strict mode errors, non-strict silently truncates and breaks the HTML. PG and SQLite are unaffected, so CI on SQLite never sees it.
**Why:** `table.text('content')` is `TEXT` (65 535 bytes) on MySQL [VERIFIED: migration `1763370568724` l.29].
**How to avoid:** a migration that runs **only on MySQL**: `ALTER TABLE course_contents MODIFY content MEDIUMTEXT NULL` (16 MB). Do the same for `description` if it becomes rich. Skip it on SQLite (no `.alter()` there, see the widen_users_pii migration) and on PG (`text` is unbounded). The `down()` is guarded like `widen_users_pii_columns` (refuse if any value is longer than 65 535). Also add a server-side max length on `content` (e.g. 1 MB in the validator) to bound sanitizer CPU.

### Pitfall 6: sharp on Infomaniak
**What goes wrong:** the build pod installs without the right `@img/sharp-linux-*` binary, and the app fails when sharp loads.
**Why:** the binaries are optionalDependencies selected by os/cpu/libc. npm bug #4828: a `package-lock.json` generated on macOS can omit other platforms' optional deps [CITED: sharp install docs]. The pod's glibc version is unknown here; the prebuilt needs glibc ≥ 2.28 or musl ≥ 1.2.5 [CITED].
**How to avoid:**
1. After `bun add sharp`, run `npm i --package-lock-only` and check that `package-lock.json` lists `node_modules/@img/sharp-linux-x64` and `@img/sharp-libvips-linux-x64`. If they are missing, add them with `npm i --package-lock-only --os=linux --cpu=x64 --libc=glibc sharp`.
2. Before merging, run on the pod (Infomaniak SSH or a one-off build command): `ldd --version | head -1; node -p "process.arch"`.
3. Load sharp lazily (Pattern 4) so a failure only breaks uploads.
4. Fallback: `@img/sharp-wasm32` [CITED], slower but platform-independent.

All of this is [ASSUMED] until the pod is checked; the planner adds a human-verify step at deploy.

### Pitfall 7: Rich description vs the builder details panel
**What goes wrong:** the details panel (`details-panel.tsx`) edits `description` in a plain textarea for every type. After D-02, a page's description is HTML, so the panel shows tags, and typing there saves unsanitized plain text into an HTML field.
**How to avoid:** see Open Question 1. Recommendation: for `page` rows, the panel shows the description read-only as compact `.ed-content` with a « Modifier dans les paramètres » link (S3). Server-side, sanitize `description` with the description profile on every write path anyway.

### Pitfall 8: Leave guard and edit-mode toggle
The edit-mode switch is an Inertia **POST**. The existing guard explicitly treats `/edit-mode` as leaving. The new `useUnsavedGuard` must keep that exemption logic, or turning the mode off with a dirty editor silently discards the edits (5.3 CR-01 regression class).

### Pitfall 9: Source-mode round trip loses content silently
Switching from the textarea back to visual parses the HTML through the schema. Anything the schema lacks is dropped without a report; UI-SPEC S6 accepts this and the notice says so. The danger is the reverse case, where the **sanitizer allows something the schema cannot parse**: then loading a saved page in the editor and saving again loses it. The examples are `thead` and `th[scope]`: ProseMirror's table parser reads `tr` rows inside `thead` [ASSUMED], but the `scope` attribute is lost unless TableHeader gets an attribute. Either add `scope` to TableHeader or drop `th[scope]` from the contract. **Rule for the planner: every allow-listed attribute needs a schema attribute, and the contract fixture test (Pitfall 2) enforces it.**

### Pitfall 10: Existing test expectations change
- `tests/functional/learn_sanitize.spec.ts` asserts `src="/uploads/a.png"` survives; under the new contract it is removed. Update the test.
- `tests/browser/builder.spec.ts` l.433-439 (`#contentType` select) changes with the chooser (UI-SPEC lists it).
- `tests/unit/safe_url.spec.ts` gains the Vimeo cases.
- **D-06 amends EDITPAGE-01 too.** Its text says the learner outline carries « no description ». `tests/functional/courses_show.spec.ts` l.154-158 asserts that the description is never sent (`assert.isNull(row.description)`). Keep that assertion for flag-off rows, add a flag-on case, and amend the EDITPAGE-01 text in REQUIREMENTS.md together with EDITPAGE-03.

## Code Examples

### Palette mark (pattern for EdColor / EdMark)
```ts
// Source: Tiptap Mark API (core 3.35); class-only output per UI-SPEC S8
import { Mark } from '@tiptap/core'
export const PALETTE = ['emphasis', 'info', 'success', 'warning', 'danger', 'subtle'] as const
export const EdColor = Mark.create({
  name: 'edColor',
  addAttributes: () => ({ key: { default: null, rendered: false } }),
  parseHTML: () => [{
    tag: 'span[class]',
    getAttrs: (el) => {
      const key = (el as HTMLElement).className.match(/\bed-color-(\w+)\b/)?.[1]
      return key && (PALETTE as readonly string[]).includes(key) ? { key } : false
    },
  }],
  renderHTML: ({ mark }) => ['span', { class: `ed-color-${mark.attrs.key}` }, 0],
  addCommands() {
    return {
      setEdColor: (key: string) => ({ commands }) => commands.setMark(this.name, { key }),
      unsetEdColor: () => ({ commands }) => commands.unsetMark(this.name),
    } as any
  },
})
```

### Removal report (inventory diff)
```ts
// Source: sanitize-html 2.18.2 onOpenTag (verified at runtime to receive raw attribs, incl. <script>)
function inventory(html: string, run: (h: string, onOpenTag: (t: string, a: Record<string,string>) => void) => string) {
  const bag = new Map<string, number>()
  const add = (k: string) => bag.set(k, (bag.get(k) ?? 0) + 1)
  const out = run(html, (tag, attrs) => {
    add(`balise ${TAG_MAP[tag] ?? tag}`)
    for (const [name, value] of Object.entries(attrs)) {
      if (/^on/i.test(name)) add(`attribut ${name.toLowerCase()}`)
      const scheme = /^\s*(javascript|data|vbscript):/i.exec(value)?.[1]
      if ((name === 'href' || name === 'src') && scheme) add(`lien ${scheme.toLowerCase()}:`)
      if (name === 'style') for (const p of value.split(';')) { const k = p.split(':')[0]?.trim().toLowerCase(); if (k) add(`style ${k}`) }
      if (name === 'class') for (const c of value.split(/\s+/).filter(Boolean)) add(`classe ${c}`)
    }
  })
  return { out, bag }
}
// removed = for each key: max(0, before.get(k) - after.get(k)), turned into labels; iframe hosts handled the same way
```

### Migration shape (cross-engine)
```ts
// course_contents.show_description (D-06) — add column is safe on SQLite (no rebuild)
this.schema.alterTable('course_contents', (t) => { t.boolean('show_description').notNullable().defaultTo(false) })
// courses.image_max_mb (nullable int), app_settings.page_image_max_mb (int, default 5)
// course_image_uploads: course_id FK CASCADE, content_file_id FK CASCADE, created_at; primary([course_id, content_file_id])
// MySQL only: MODIFY content MEDIUMTEXT (Pitfall 5), guarded down()
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Tiptap 2 `History`, separate `Underline`/`Link` packages | Tiptap 3: `UndoRedo`, Underline + Link + ListKeymap + TrailingNode inside StarterKit; `TableKit`; `@tiptap/extensions` (Placeholder…) | Tiptap 3.0 (2025) | Fewer packages; configure link/underline via StarterKit |
| `useEditor` rendering immediately | `immediatelyRender: false` for SSR | Tiptap 2.5+/3 | Required under Inertia SSR |
| sharp `withMetadata()` opt-out | metadata stripped by default; `keepMetadata`/`withMetadata` opt-in; `autoOrient` constructor option | sharp 0.33–0.34 | Must auto-orient explicitly |
| sharp prebuilt via `install` script download | binaries as `@img/*` optionalDependencies | sharp 0.33 | Lockfile/platform pitfalls (Pitfall 6) |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | All npm packages legitimate (slopcheck unavailable) | Package audit | Supply-chain; mitigated by human-verify checkpoint |
| A2 | Inertia SSR renders the Suspense fallback for an unpreloaded `React.lazy` editor | Pattern 1 | Hydration warning/blank editor; fallback is `useEffect` mount flag |
| A3 | `@tiptap/extension-highlight` v3 stores inline style / data-color | Don't install | None (custom mark needed anyway) |
| A4 | Google Docs paste handled by Bold parse rules; Word desktop lists become paragraphs | Pattern 2 | D-21 partially unmet for Word desktop lists |
| A5 | highlight.js `xml` grammar registers alias `html` in lowlight | Pattern 3 | Language picker « HTML » unhighlighted; fix by `registerAlias` |
| A6 | Infomaniak pod is linux-x64 glibc ≥ 2.28; proxy accepts ≥ cap bodies | Pitfalls 4, 6 | Uploads fail in prod; wasm fallback / lower cap |
| A7 | `limitInputPixels` semantics on animated input; frame cap 300 | Pattern 4 | Memory spike on huge GIFs |
| A8 | ProseMirror table parse accepts `thead` rows | Pitfall 9 | Pasted/source tables with thead lose header row |
| A9 | Upload throttle 30/min/user is adequate | Pattern 4 | Annoyance or weak abuse guard |
| A10 | Vimeo `dnt=1` limits new cookies | Pattern 8 | Privacy claim in docs overstated |

## Open Questions (RESOLVED 2026-11-24, owner answers)

- Q1 RESOLVED: panel shows page descriptions read-only with a link to « Paramètres » (owner: « Lecture seule + lien »).
- Q2 RESOLVED: accepted; only demo data exists, legacy images disappear at render, documented (owner: « Non, accepté »).
- Q3 RESOLVED: ship Google Docs / Word Online paste with a test, document the Word desktop limit; the MsoList converter is not built (Claude, per recommendation).
- Q4 RESOLVED: platform cap range 1–20 Mo, default 5 (owner). UI-SPEC S10 amended.
- Q5 RESOLVED: not needed now.
- Scope RESOLVED: plan all 10 plans; drop order if late: 1) copy-from-URL, 2) code colouring, 3) per-course cap, 4) rich description (owner: « Tout planifier, ordre de repli »). Copy-from-URL and code colouring go in the latest waves.


1. **Rich description vs plain-text descriptions (D-02, S9, details panel)**
   - What we know: every content type stores a plain-text `description`. The builder panel edits it as plain text. D-02 makes the page description rich.
   - Unclear: should the panel still edit page descriptions, and do the newlines of legacy plain descriptions matter?
   - Recommendation: the panel shows page descriptions read-only with a link to « Paramètres ». Render legacy text through the description profile (newlines collapse). If the owner objects, convert `\n` to `<br>` at render when the value has no `<`.
2. **Legacy page images outside the new route**
   - Old pages may hold `<img src="/uploads/…">` or external URLs, which disappear at render under D-11/D-20. Recommendation: accept it (D-20 says drop) and list it in the docs. A grep of the demo database before deploying tells whether any exist.
3. **Word desktop lists (D-21)**
   - Recommendation: ship with Google Docs and Word Online (real `<ul>/<ol>`) covered by a paste test, and document the Word desktop limit. If the owner needs it, a ~40-line `transformPastedHTML` converting `MsoListParagraph` runs into `<ul>` is the add-on.
4. **Platform cap range 1–50 vs the 20 MB bodyparser limit** → recommend 1–20 (Pitfall 4). Needs owner or UI-SPEC acknowledgement.
5. **Cross-course copy of image URLs**: not needed now. Bulk duplicate stays within one course [VERIFIED]. A future course-copy feature must rewrite the course id inside image URLs (Pattern 5).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js (local) | everything | ✓ | v24.20.0 | — |
| Node.js (Infomaniak) | sharp ≥ 20.9 | ✓ (app already runs) | unknown exact [ASSUMED ≥ 20] | — |
| sharp prebuilt (local darwin-arm64) | image pipeline | ✓ via optional dep | 0.35.5 | — |
| sharp prebuilt (Infomaniak linux) | image pipeline | ? | glibc unknown | `@img/sharp-wasm32` |
| Playwright browsers | browser/axe tests | ✓ (suite ran 81/81 in 5.4) | 1.64 | — |
| PostgreSQL/MySQL for CI | migrations | CI matrix | — | SQLite locally; run `docker compose up mysql` once for the MEDIUMTEXT migration |
| Outbound HTTP from Infomaniak pod | copy-from-URL | ? [ASSUMED yes] | — | feature degrades to upload only |

**Missing dependencies with no fallback:** none blocking.
**With fallback:** sharp on the pod (wasm); copy-from-URL egress (upload only).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Japa 4 (`@japa/runner` 4.5, api-client, browser-client 2.3 on Playwright 1.64, `@axe-core/playwright` 4.14) |
| Config file | `adonisrc.ts` (suites), `tests/bootstrap.ts` |
| Quick run command | `node ace test unit` and `node ace test functional --files=tests/functional/<file>.spec.ts` |
| Full suite command | `node ace test unit functional` then `node ace db:seed && node ace test browser` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PAGE-06/08 | Allow-list: contract fixture passes unchanged; `<script>`, `onerror`, `javascript:`, `//host`, foreign iframe, `style color`, unknown class removed; report labels exact | unit | `node ace test unit --files=tests/unit/rich_html.spec.ts` | ❌ Wave 0 |
| PAGE-06/08 | **SC6:** PUT/POST a page with `<script>`, `<img onerror>`, `<a href="javascript:">` → 200, stored HTML clean, `removed` lists the 3 labels | functional | `node ace test functional --files=tests/functional/page_content_save.spec.ts` | ❌ |
| PAGE-06 | Description profile on every write path (createContent, updateContent, page form) | functional | same file | ❌ |
| PAGE-07 | `/learn` render profile: legacy unsafe HTML cleaned, render attrs added, code highlighted server-side, `.ed-table` wrapper | functional | `tests/functional/learn_sanitize.spec.ts` (update `/uploads` expectation) | ✅ update |
| PAGE-07 | Draft page: editor 200, learner 404 | functional | `tests/functional/page_content_save.spec.ts` | ❌ |
| PAGE-08 | **SC6 render:** seeded XSS page → no `dialog` event, no `window.__xss` set, in light+dark | browser | `node ace test browser --files=tests/browser/page_content.spec.ts` | ❌ |
| PAGE-01 | Chooser → Page → form → create → « Enregistrer et afficher » lands on `/learn` with content | browser | same | ❌ |
| PAGE-01/D-04 | Edit mode on with page shown stays on `/learn`; editor; Ctrl+S saves; leave guard; conflict 409 alert | browser | `tests/browser/page_content.spec.ts`, `tests/browser/header.spec.ts` (new test) | ❌ / ✅ extend |
| PAGE-02/05 | Toolbar produces h2–h4, marks, lists, link, table; round trip `removed.length === 0` | browser | `page_content.spec.ts` | ❌ |
| PAGE-03 | Upload JPG → WebP stored, ≤ 2000 px, no EXIF (fixture with GPS), dedup; SVG/oversize/non-image rejected with right error; staff preview before save; learner 403 on unattached; attach on save; IDOR id stripped | functional | `node ace test functional --files=tests/functional/page_images.spec.ts` | ❌ |
| PAGE-03 | Import from URL: blocked 127.0.0.1 / `[::ffff:127.0.0.1]` / `2130706433` / redirect to 169.254.169.254; size cap mid-stream; timeout; non-image | functional (local server + injected lookup) | `tests/functional/safe_fetch.spec.ts` | ❌ |
| PAGE-03/D-16 | Orphan purge: unattached > 48 h deleted (row + blob), < 48 h kept, attached kept, attach→housekeep→detach→48 h purged, dry-run deletes nothing | functional | `tests/functional/image_purge.spec.ts` | ❌ |
| D-14 | Effective cap = min(course, platform); course cap > platform rejected; admin range validation | functional + unit | `tests/functional/app_settings.spec.ts` (extend), `tests/unit/app_setting_validator.spec.ts` | ✅ extend |
| PAGE-04 | `vimeoEmbedUrl`/`videoEmbed` cases; foreign host → null | unit | `node ace test unit --files=tests/unit/safe_url.spec.ts` | ✅ extend |
| PAGE-04 | CSP header has both frame hosts; `/learn` « Vidéo » Vimeo → iframe, other → link card | functional + browser | `tests/functional/learn_sanitize.spec.ts` / `page_content.spec.ts` | ✅ / ❌ |
| a11y | axe critical/serious on the 5 UI-SPEC targets (chooser, form with errors, `/learn` editor, image dialog error, learner page with every element light+dark) | browser | `node ace test browser --files=tests/browser/page_content_a11y.spec.ts` | ❌ |

### Sampling Rate
- **Per task commit:** the task's own spec file (`--files=`) + `bun run typecheck`
- **Per wave merge:** `bun run lint && bun run typecheck && bun run check:debt && node ace test unit functional`
- **Phase gate:** full suite incl. seeded browser suite green; one manual MariaDB migration run (MEDIUMTEXT) before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `tests/fixtures/images/` — small JPG with EXIF GPS + orientation 6, PNG, animated GIF (3 frames), SVG, a `.jpg` that is really text, a > cap file (generate in test with sharp `create` instead of committing big files)
- [ ] `tests/fixtures/rich_html_contract.html` — every S8 element (shared by unit + browser round-trip tests)
- [ ] `tests/functional/helpers/` — local HTTP server helper for safe_fetch tests (redirect, slow, large, non-image routes)
- [ ] Extend `database/seeders/course_content_seeder.ts` sample page with all contract elements and one seeded image (UI-SPEC)

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no (existing session auth) | — |
| V3 Session Management | no | — |
| V4 Access Control | yes | `CoursePolicy` (`edit`, `viewAsStaff`, `learn`) via bouncer; shared image-access service; course-scoped queries |
| V5 Input Validation / Output Encoding | yes | VineJS validators (+ max lengths); sanitize-html allow-list on save and render |
| V6 Cryptography | no (SHA-256 dedup only, `node:crypto`) | — |
| V12 Files & Resources | yes | sharp sniff + re-encode, size caps, storage outside webroot, `nosniff`, SSRF guard |
| V13 API | yes | CSRF via Shield (`X-XSRF-TOKEN`), limiter on upload/import |
| V14 Config | yes | CSP `frame-src` 2 hosts, `img-src` unchanged |

### Threat List (for the planner's threat models)
| # | Threat | STRIDE | Mitigation | Test |
|---|--------|--------|------------|------|
| T1 | Stored XSS via source mode (`<script>`, `on*`, `javascript:`, `data:` URLs, `//host` links) | Tampering/Elevation | Save + render allow-list; `allowProtocolRelative: false`; schemes http/https/mailto | unit + functional SC6 + browser SC6 |
| T2 | CSS-based UI redress (free classes like `fixed inset-0 z-50`, inline position styles) | Spoofing | Class allow-list exact; only `text-align: center|right` | unit |
| T3 | Iframe to arbitrary host / clickjacking-style embeds | Tampering | `allowedIframeHostnames` + exact src regex + CSP `frame-src` | unit + CSP header test |
| T4 | IDOR: referencing another course's image id in HTML to gain access | Info disclosure/Elevation | Attach only staged/attached-in-course ids; strip + report others | functional |
| T5 | IDOR on image route: learner reads draft/unenrolled course images | Info disclosure | Shared access service = `files.download` rules; staging access staff-only | functional |
| T6 | SSRF via copy-from-URL (loopback, RFC1918, link-local metadata 169.254.169.254, IPv6 ULA, IPv4-mapped, NAT64, DNS rebinding, redirects) | Info disclosure | Lookup-time check on every resolved address (no TOCTOU), IP-literal check, redirect re-check (≤3), http/https only, ports 80/443 | functional |
| T7 | Decompression bomb / huge animated GIF / slow-loris remote | DoS | `limitInputPixels` 40 MP, frame cap, size cap before decode (multipart limit + `file.size`) and while streaming, total timeout, limiter | functional |
| T8 | Malicious file disguised as image (SVG with script, HTML polyglot) | Tampering | Format whitelist from sharp; always re-encode to WebP (polyglot payload destroyed); served `image/webp` + `nosniff` | functional |
| T9 | Privacy leak: EXIF GPS in teacher photos; third-party tracking of learners | Info disclosure | sharp strips metadata; images copied locally (D-12); youtube-nocookie; Vimeo `dnt=1` | functional (EXIF absent) |
| T10 | Sanitizer CPU DoS with huge payload | DoS | Validator max length on `content` (e.g. 1 MB) and `description` (e.g. 20 KB) | functional |
| T11 | Lost update (two editors) | Tampering | `updatedAt` token → 409 + conflict Alert (second granularity — documented limit) | browser |
| T12 | CSRF on upload/import/save | Spoofing | Shield CSRF; `sendJson` `redirect: 'manual'`; multipart via fetch with `X-XSRF-TOKEN` | existing `csrf.spec.ts` pattern |
| T13 | Purge deletes a file still in use (race with dedup re-upload / trash purge) | Tampering (data loss) | Purge requires no pivot AND all staging rows > 48 h; trash purge skips recent staging; blob unlink after commit | functional |

## Plan Split and Size Estimate

**Proposed plans (fine granularity, 10 plans, 4 waves):**

| Wave | Plan | Content | Reqs | Est. 🟡 H / A |
|------|------|---------|------|-------|
| 1 | 06-01 Allow-list + report + render | `rich_html.ts` (profiles, report, server highlight, render attrs), replace `sanitize_html.ts` callers, description profile on all write paths, max lengths, unit + functional | PAGE-06, PAGE-08 | 1.5 / 0.4 |
| 1 | 06-02 Schema + caps | migrations (show_description, image caps, staging table, MySQL MEDIUMTEXT), AppSetting field + admin « Fichiers » tab, course cap field, effective-cap helper | D-06, D-14 | 1.5 / 0.4 |
| 1 | 06-03 Video URLs + CSP | `vimeoEmbedUrl`/`videoEmbed`, shield frame-src, `/learn` « Vidéo » fix (folded todo), unit tests | PAGE-04 | 0.5 / 0.15 |
| 2 | 06-04 Image backend | sharp (+ lockfile + human-verify), `PageImageService`, `storeLocalFile`, upload + serve routes, shared access service, limiter, attach-on-save helper, orphan purge in `trash:purge` | PAGE-03 | 2 / 0.5 |
| 2 | 06-05 Copy-from-URL | `safe_fetch.ts`, import route, tests with local server | PAGE-03 (D-12) | 1 / 0.25 |
| 2 | 06-06 Editor core | Tiptap install, extension set (Pattern 2), custom marks/nodes, toolbar (roving tabindex, dropdowns), source mode, paste, lazy loading, `.ed-content` CSS | PAGE-01/02/05/08 | 3 / 0.75 |
| 3 | 06-07 Editor dialogs | link, image (upload/URL tabs, alt, progress), video dialogs; code-block language select | PAGE-02/03/04 | 1.5 / 0.4 |
| 3 | 06-08 Chooser + page form | S1, S2 trim, S3 create/settings routes + controller, builder row actions (S11), S9 descriptions, builder.spec update | PAGE-01, D-01..D-06 | 2 / 0.5 |
| 4 | 06-09 In-place editing on /learn | draft visibility fix, EDITPAGE-03 amendment (validator, controller, switch, REQUIREMENTS text), S4 header/status/conflict/cleaned Alert/discard, `useUnsavedGuard`, Ctrl+S | PAGE-01/07, D-04/D-05/D-18 | 2 / 0.5 |
| 4 | 06-10 Seed, docs, E2E + axe | seeder page, README + `docs/` media section, browser SC6, round-trip contract test, 5 axe targets light/dark | PAGE-07/08, D-22 | 1.5 / 0.4 |
| | **Total** | | | **≈ 16.5 H / ≈ 4.25 A days** |

H and A figures use the ROADMAP's 🟡 convention; they are estimates, not measured [ASSUMED]. The roadmap budgeted 10-20 H / 1.5-2.5 A. The A figure is now about 1.7× the top of that range because the discussion added scope.

**Against v0.1 (2026-12-20):** 26 calendar days remain, and Phase 3 (3-4 H / 0.6-0.8 A) is also in v0.1. STATE.md already names Phase 3 as the first thing to drop. **If Phase 6 does not fit, drop in this order:**
1. **06-05 copy-from-URL.** Upload covers PAGE-03 (« upload or URL » is satisfied by upload plus an external-link fallback only if the owner agrees). Saves about 1 H / 0.25 A.
2. **Server syntax highlighting.** Keep code blocks with the language class but no colours: about 0.5 H off 06-01 and 06-06.
3. **Course-level cap** (keep the platform cap): about 0.5 H off 06-02.
4. **Rich description** (keep plain text; makes Pitfall 7 and Open Question 1 moot): about 0.5 H.
5. Do not drop in-place editing (D-04), the sanitizer report (D-18) or tables and images: they are the requirements and the owner's core asks.

## Sources

### Primary (HIGH confidence)
- npm registry (`npm view`, 2026-11-24): versions, peerDependencies, repos, creation dates, install scripts for @tiptap/* 3.35.0, lowlight 3.3.0, highlight.js 11.12.0, sharp 0.35.5 (+ `@img/*` optional deps), sanitize-html 2.18.2
- Package tarballs inspected (`npm pack`, not installed): `@tiptap/extension-table` (renderHTML colgroup/style), `extension-link` (default target/rel), `extension-text-align`, `extension-heading` (Mod-Alt shortcuts, parse levels), `extension-code-block` (Mod-Alt-c), `extension-code-block-lowlight` (Decoration.inline), `extension-image` (allowBase64), `starter-kit` (contents), `html` (happy-dom peer)
- Installed `node_modules/sanitize-html/README.md` 2.18.2 + runtime checks (onOpenTag raw attribs incl. script, `excludeTag`, `allowProtocolRelative`, attribute escaping)
- Local Node 24 runs: `net.BlockList` IPv4-mapped matching; `http.get` lookup called with `{all:true}`; IP literals skip lookup; WHATWG URL numeric host normalization
- https://sharp.pixelplumbing.com/install, /api-constructor, /api-output
- https://tiptap.dev/docs/editor/getting-started/install/react (immediatelyRender)
- Codebase: `app/helpers/sanitize_html.ts`, `app/services/file_storage_service.ts`, `app/services/trash_purge_service.ts`, `app/controllers/files_controller.ts`, `course_contents_controller.ts`, `edit_mode_controller.ts`, `config/shield.ts`, `config/bodyparser.ts`, `inertia/lib/safe_url.ts`, `inertia/lib/builder_save_queue.ts`, `edit-mode-switch.tsx`, migrations, `tests/browser/header.spec.ts`, `tests/functional/learn_sanitize.spec.ts`

### Secondary (MEDIUM confidence)
- help.vimeo.com articles (via search): unlisted `?h=` hash placement, `dnt` parameter description

### Tertiary (LOW confidence)
- Training knowledge on Google Docs / Word paste HTML shapes (A4), ProseMirror thead parsing (A8)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions and APIs read from registry and tarballs
- Architecture: HIGH — derived from current code paths; the four integration blockers are verified in source
- Pitfalls: HIGH for 1–5, 7–10 (code-verified); MEDIUM for 6 (deployment environment unverified)
- Estimates: LOW — heuristic

**Research date:** 2026-11-24
**Valid until:** 2026-12-24 (Tiptap releases weekly; re-check the exact pin before install)
