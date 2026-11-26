---
phase: 06
slug: page-content
status: verified
threats_open: 0
asvs_level: 1
block_on: high
created: 2026-11-26
---

# Phase 06 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Audited against HEAD `631cd0a`. Every `mitigate` row below was checked in the code, not in the plans.
> Abbreviations: CCC = `app/controllers/course_contents_controller.ts`, PCC = `app/controllers/page_contents_controller.ts`, PIC = `app/controllers/page_images_controller.ts`, RH = `app/helpers/rich_html.ts`, SF = `app/helpers/safe_fetch.ts`.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| teacher HTML (editor, source mode, paste, legacy rows) → database | untrusted markup stored for other users | page body and description HTML |
| database → learner browser (`dangerouslySetInnerHTML`, 4 sinks) | stored HTML injected into learner sessions | render-profile HTML |
| browser multipart → server → sharp | untrusted bytes and filenames | image files up to the cap (1–20 Mo) |
| teacher URL → server egress | server-side request to a teacher-chosen host | remote image bytes |
| image route → any authenticated user | course material read by id | WebP page images |
| HTML image id → file pivot | an id in saved HTML grants read access through the pivot | `content_content_files` rows |
| teacher video URL → learner iframe | third-party content in the learner page | YouTube / Vimeo player |
| admin form → `app_settings`, course form → `courses.image_max_mb` | privileged input bounding every upload | integer caps |
| nightly job → storage | irreversible deletion | image blobs |
| npm registry → build | third-party code on the server and in the browser | tiptap, lowlight, highlight.js, sharp |

---

## Threat Register

| Threat ID | Category | Component | Disposition | Mitigation (evidence in code; locking test) | Status |
|-----------|----------|-----------|-------------|---------------------------------------------|--------|
| T-06-01 | Tampering / Elevation | `sanitizeRich` | mitigate | Tag list RH:55-84, attributes RH:121-135, schemes RH:145, `allowProtocolRelative: false` RH:147, `safeHref` RH:102-106, render pass on `/learn` CCC:170. Tests: `tests/unit/rich_html.spec.ts:20,30`, `tests/functional/learn_sanitize.spec.ts:28` | closed |
| T-06-02 | Spoofing (UI redress) | class/style allow-list | mitigate | `allowedClasses` regexes RH:136-141, `allowedStyles` text-align center/right only RH:142-144, unknown span/mark/div unwrapped RH:185-191. Test: `rich_html.spec.ts:62` | closed |
| T-06-03 | Tampering | iframe | mitigate | `VIDEO_SRC` RH:41-42, two hostnames RH:148, `exclusiveFilter` requires `VIDEO_SRC` and a `div.ed-video` parent RH:182-184. Test: `rich_html.spec.ts:30` | closed |
| T-06-04 | Information disclosure | `img src` | mitigate | `PAGE_IMAGE_SRC` RH:40, filter RH:180-181, `allowedSchemesByTag: { img: [] }` RH:146; ownership enforced by T-06-21. Test: `rich_html.spec.ts:85` | closed |
| T-06-05 | Denial of service | platform cap | mitigate | `range([1, 20])` `app/validators/app_setting.ts:143`; multipart `limit: '20mb'` `config/bodyparser.ts:50`. Tests: `tests/functional/app_settings.spec.ts:467` (invalid inputs), `tests/unit/app_setting_validator.spec.ts` | closed |
| T-06-06 | Elevation of privilege | `PUT /admin/settings/files` | mitigate | `PlatformSettingsPolicy.manage` `app/controllers/app_settings_controller.ts:74`. Test: `app_settings.spec.ts:101` (teacher 403), `:111` | closed |
| T-06-07 | Repudiation | cap change | mitigate | `admin.settings.update` audit row inside the transaction `app_settings_controller.ts:105-117`. Test: `app_settings.spec.ts:449` | closed |
| T-06-08 | DoS / data loss | MySQL TEXT 64 KB | mitigate | `database/migrations/1793800000004_*.ts:22-27` MEDIUMTEXT for `content` and `description` (WR-02), guarded `down()` :29-51; validator max lengths (T-06-33). Not yet executed on MySQL/MariaDB (see Operational follow-ups) | closed |
| T-06-09 | Information disclosure (GDPR) | staging table | accept | AR-01 | closed |
| T-06-10 | Tampering | iframe host | mitigate | Exact host sets `inertia/lib/safe_url.ts:27-33,48,40,55`; CSP `frameSrc` two hosts `config/shield.ts:18`. Tests: `tests/unit/safe_url.spec.ts:59,91,106`, `tests/functional/video_embed.spec.ts:6` | closed |
| T-06-11 | Information disclosure (privacy) | embeds | mitigate | nocookie host `safe_url.ts:45`; `dnt=1` RH:240-243 and `inertia/pages/courses/learn.tsx:763`; `referrerpolicy` RH:238 and `learn.tsx:771`; `imgSrc` stays `'self' data: blob:` `config/shield.ts:14`. Tests: `rich_html.spec.ts:107,129` | closed |
| T-06-12 | Tampering | fallback link | mitigate | `isSafeLink(url)` then `rel="noopener noreferrer"` `learn.tsx:783-785`. Test: `safe_url.spec.ts:18`; browser `page_content.spec.ts:287` | closed |
| T-06-SC | Tampering | npm installs | mitigate | Exact pins `package.json:106-116,123-124,135`; sharp 0.35.5 has no install scripts (checked in `node_modules/sharp/package.json`); registry check and owner go-ahead recorded in `06-04-SUMMARY.md` Task 1 | closed |
| T-06-13 | Denial of service | sharp native binary | mitigate | Tracked `bun.lock:504,520` lists `@img/sharp-linux-x64@0.35.5`; lazy `await import('sharp')` `app/services/page_image_service.ts:52`; wasm fallback documented in `06-04-SUMMARY.md` Post-deploy. Pod check pending (see Operational follow-ups) | closed |
| T-06-14 | Information disclosure | GET image | mitigate | `canViewCourseImage` `app/services/content_file_access_service.ts:58-78` (course-scoped contents :64,86-88; staff + staging row :69-77), called at PIC:144-155. Tests: `tests/functional/page_images.spec.ts:303,316,326,354,366` | closed |
| T-06-15 | Denial of service | sharp decode | mitigate | Size cap before decode PIC:32-41; `limitInputPixels: 40_000_000` `page_image_service.ts:59`; `MAX_FRAMES = 300` :20,69; limiter 30/min/user `start/limiter.ts:86-91` on `start/routes.ts:381,385`. Tests: `page_images.spec.ts:117,204,267` | closed |
| T-06-16 | Tampering | disguised files, SVG, polyglots | mitigate | Format from `metadata().format` `page_image_service.ts:64-68`; always `.webp()` :74; served `image/webp` + `nosniff` PIC:173-175. Tests: `page_images.spec.ts:117,204,303` | closed |
| T-06-17 | Information disclosure (privacy) | EXIF GPS | mitigate | No `keepMetadata`/`withMetadata` call in `page_image_service.ts:72-75`. Test: `page_images.spec.ts:86` (asserts no EXIF) | closed |
| T-06-18 | Spoofing (CSRF) | POST upload | mitigate | Shield CSRF enabled, `exceptRoutes: []` `config/shield.ts:30-35`; client header `inertia/lib/upload_image.ts:45`. Test: `tests/functional/csrf.spec.ts:22,66` | closed |
| T-06-19 | Elevation of privilege | upload | mitigate | `CoursePolicy.edit` PIC:30 and :79; no role checks in the controller (`check:debt`, `package.json:20`). Tests: `page_images.spec.ts:241`, `page_images_import.spec.ts:128`, `route_guard.spec.ts:142,155` | closed |
| T-06-20 | Repudiation | upload | mitigate | `page_image.upload` audit row PIC:51-56. Test: `page_images.spec.ts:171` | closed |
| T-06-21 | Information disclosure / Elevation | `syncPageImages` | mitigate | URL course id must match and the id must be staged for or attached in the course `app/services/page_image_attach_service.ts:28-47`; others stripped and reported :56-66,101. Tests: `tests/functional/page_image_attach.spec.ts:93,108,123` | closed |
| T-06-22 | Tampering (data loss) | purge | mitigate | No pivot AND staged AND no staging row younger than 48 h `app/services/image_purge_service.ts:46-51`, re-checked on delete :79-84; blobs unlinked after commit :108,114; dry run :66-73; `forceDelete` skips recent staging `app/services/trash_purge_service.ts:133-138`. Tests: `tests/functional/image_purge.spec.ts:89,101,112,150,163,181` | closed |
| T-06-23 | Repudiation | purge | accept | AR-02 | closed |
| T-06-24 | Tampering | paste / source mode | mitigate | Schema drops unknown attributes `inertia/components/editor/extensions/index.ts:42,49`; `isAllowedUri` :172, `protocols: []` :170; server filter authoritative (T-06-31). Browser test `page_content.spec.ts:255` | closed |
| T-06-25 | Spoofing | editor output classes | mitigate | Marks and nodes render only palette/callout/video classes `extensions/palette.ts:34`, `callout.ts:42`, `video.ts:51`. Browser round trip `page_content.spec.ts:141` | closed |
| T-06-26 | Information disclosure | remote images in paste | mitigate | Image parses only `img[src^="/courses/"]` `extensions/index.ts:154`; server filter T-06-04 | closed |
| T-06-27 | Tampering | link dialog | mitigate | `isAllowedHref` `inertia/components/editor/dialogs/link-dialog.tsx:16`; server `safeHref` RH:102-106,155-158 | closed |
| T-06-28 | Spoofing (CSRF) | XHR upload | mitigate | `X-XSRF-TOKEN` `upload_image.ts:45`; redirect or non-JSON reported as `session`, never success :56-58 | closed |
| T-06-29 | Tampering | video dialog | mitigate | `videoEmbed` exact hosts `video-dialog.tsx:28`, others become links only if `isSafeLink` :34; editor node re-checks `VIDEO_SRC` `extensions/video.ts:16-19,39`; server T-06-03 + CSP | closed |
| T-06-30 | Tampering / data loss | leaving with edits | mitigate | `useUnsavedGuard` `inertia/lib/unsaved_guard.ts:17-39` incl. `POST /edit-mode`; used at `learn.tsx:172`. Test: `tests/unit/unsaved_guard.spec.ts:8,29` | closed |
| T-06-31 | Tampering / Elevation | every content write path | mitigate | `sanitizeRich(…, 'save')` in `store` PCC:70, `createContent` CCC:487, `updateContent` CCC:565 (any content type); no other writer of `content` takes request HTML. Tests: `tests/functional/page_content_save.spec.ts:110,311,414` | closed |
| T-06-32 | Information disclosure | images in saved HTML | mitigate | `syncPageImages` inside the save transaction PCC:92, CCC:504, CCC:579. Test: `page_content_save.spec.ts:335` | closed |
| T-06-33 | Denial of service | sanitizer CPU | mitigate | `maxLength(1_000_000)` / `maxLength(20000)` `app/validators/page_content.ts:6,25`, `app/validators/course_content.ts:52-53,78-79`. Test: `page_content_save.spec.ts:405` | closed |
| T-06-34 | Tampering (lost update) | in-place save, settings | mitigate | `updatedAt` token → 409 CCC:552-554; re-check on the row-locked read (WR-01) CCC:572-575 and PCC:165-170 via `lockedContent` `app/services/course_structure_service.ts:65-71`. Tests: `page_content_save.spec.ts:256,386`. Second granularity is a documented limit; `forUpdate` path unexercised on PG/MySQL (see follow-ups) | closed |
| T-06-35 | Information disclosure | drafts on /learn | mitigate | Unpublished `?content=` only when `CoursePolicy.edit` allows CCC:117,125; `pageSource`/`imageMaxMb` only for editors in edit mode CCC:177-183. Tests: `page_content_save.spec.ts:459,493` | closed |
| T-06-36 | Elevation of privilege | page routes | mitigate | `CoursePolicy.edit` on every action PCC:48,65,117,140, CCC:481,529; lookups scoped by course PCC:50-53,186-195; routes in the staff group `start/routes.ts:432-439`. Tests: `page_content_save.spec.ts:94,207`, `route_guard.spec.ts:142,155` | closed |
| T-06-37 | Spoofing | form POST/PUT | mitigate | Shield CSRF `config/shield.ts:30-35` (no exempt route). Test: `csrf.spec.ts:22` | closed |
| T-06-38 | Information disclosure | `learnerOutline` | mitigate | Description kept only when `showDescription`, dates and `updatedAt` blanked `inertia/lib/builder_tree.ts:161-167`. Tests: `tests/unit/builder_tree.spec.ts:724,771`, `tests/functional/page_description.spec.ts:177` | closed |
| T-06-39 | Tampering | description rendering | mitigate | Non-page descriptions stay React text `inertia/components/builder/builder-row.tsx:66-68`, `learn.tsx:487`; page descriptions go through the sanitized path of T-06-52 | closed |
| T-06-40 | Elevation of privilege | page row links | accept | AR-03 | closed |
| T-06-41 | Tampering / data loss | dirty form | mitigate | `useUnsavedGuard` `inertia/pages/courses/contents/page_form.tsx:124`; settings sends `updatedAt` :189, server conflict flash PCC:145-148,171-174. Test: `page_content_save.spec.ts:256` | closed |
| T-06-42 | Spoofing | form submit | mitigate | Inertia `useForm` `page_form.tsx:103` + Shield CSRF `config/shield.ts:30-35` | closed |
| T-06-43 | Tampering | editor HTML in the form | accept | AR-04 | closed |
| T-06-44 | Tampering | source mode save | mitigate | Server save profile + removal report CCC:565,598-611. Browser test `tests/browser/page_editor.spec.ts:117` (no `window.__xss`); functional `page_content_save.spec.ts:311` | closed |
| T-06-45 | Tampering (lost update) | concurrent saves | mitigate | 409 → conflict state `learn.tsx:125,212-218`, « Charger la dernière version » :603; 409 body carries save-profile HTML CCC:543. Browser test `page_editor.spec.ts:193` | closed |
| T-06-46 | Elevation of privilege | edit mode on /learn | mitigate | Editor only when `courseEditing.canEdit` and `pageSource` present `learn.tsx:158-163`; `pageSource` sent to `CoursePolicy.edit` users only CCC:177-183; `contentId` scoped to the course `app/controllers/edit_mode_controller.ts:30-37`. Tests: `tests/functional/edit_mode.spec.ts:295,397,413` | closed |
| T-06-47 | Tampering (open redirect) | `contentId` | mitigate | `vine.number().min(1).withoutDecimals()` `app/validators/edit_mode.ts:9`; redirect from named route `edit_mode_controller.ts:46-51`. Test: `edit_mode.spec.ts:331` | closed |
| T-06-48 | Spoofing | PUT save | mitigate | `sendJson` sends `X-XSRF-TOKEN` and uses `redirect: 'manual'` `inertia/lib/builder_save_queue.ts:36,40,48`. Test: `csrf.spec.ts:66` | closed |
| T-06-49 | Tampering / Elevation | render of legacy HTML | mitigate | Render profile on raw rows CCC:168-174. Browser test `page_content.spec.ts:127` (seeded raw XSS, both themes); functional `learn_sanitize.spec.ts:28` | closed |
| T-06-50 | Spoofing | editor vs sanitizer drift | mitigate | Browser round trip `page_content.spec.ts:141`; unit `rich_html.spec.ts:10` (contract fixture idempotent) | closed |
| T-06-51 | Information disclosure | demo data | accept | AR-05 | closed |
| T-06-52 | Tampering / Elevation | page description | mitigate | Description profile on save in the 4 write paths PCC:80, PCC:161, CCC:494, CCC:596; on render at the 2 server sources CCC:174 and `app/helpers/builder_props.ts:73-76`, which feed the 3 description sinks (`learn.tsx:485`, `builder-row.tsx:62`, `details-panel.tsx:114`). Tests: `page_description.spec.ts:43,107,177` | closed |
| T-06-53 | Tampering | details panel overwriting HTML | mitigate | Panel read-only for pages (`settingsHref` branch, no textarea) `inertia/components/builder/details-panel.tsx:104-122` | closed |
| T-06-54 | Denial of service | description size | mitigate | `maxLength(20000)` `page_content.ts:6`, `course_content.ts:52,78`. Test: `page_content_save.spec.ts:405` | closed |
| T-06-55 | Denial of service | course cap above platform | mitigate | `belowPlatformCap` rule `app/validators/course.ts:8-15,66-72` with `platformMax` meta `app/controllers/courses_controller.ts:237,764`; `Math.min` at use `app/helpers/image_cap.ts:13`. Tests: `tests/functional/course_image_cap.spec.ts:21,38,84` | closed |
| T-06-56 | Elevation of privilege | course settings | mitigate | `CoursePolicy.edit` `courses_controller.ts:234` (`administer` on the admin path :757). Tests: `route_guard.spec.ts:142,155` | closed |
| T-06-57 | Tampering / Elevation | render pass (highlight) | mitigate | Text-only blocks `[^<]*` `app/helpers/code_highlight.ts:52`; decode then highlight.js re-escape :57-59; applied in render mode only RH:270-271. Test: `tests/unit/code_highlight.spec.ts:15,23` | closed |
| T-06-58 | Spoofing | hljs classes in stored HTML | mitigate | `code` class limited to `language-*` RH:140; foreign spans unwrapped RH:188-189. Test: `code_highlight.spec.ts:33` | closed |
| T-06-59 | Denial of service | highlighting large blocks | accept | AR-06 | closed |
| T-06-60 | Information disclosure (SSRF) | `safeFetchToFile` | mitigate | Lookup-time check on every resolved address SF:79-98; IP-literal check SF:121-123; per-hop re-check, ≤ 3 redirects SF:175-189; http/https, ports 80/443, no credentials SF:116-120; block list SF:33-60. Tests: `tests/functional/safe_fetch.spec.ts:36` (169.254.169.254, `::ffff:127.0.0.1`, `2130706433`, `0x7f.1`), `:61,73,154,165,173` | closed |
| T-06-61 | Denial of service | slow or huge remote | mitigate | 10 s total timeout SF:154,160; `content-length` and streaming byte caps SF:196-207; limiter `start/routes.ts:385`; then sharp limits. Tests: `safe_fetch.spec.ts:177,186,193`, `page_images_import.spec.ts:145` | closed |
| T-06-62 | Tampering | remote non-image / SVG | mitigate | Import goes through the same `storeForCourse` pipeline PIC:89; errors mapped PIC:116-118. Test: `page_images_import.spec.ts:80` | closed |
| T-06-63 | Information disclosure (privacy) | hotlinking | mitigate | Image copied locally PIC:87-89; only `/courses/:id/images/:fileId` survives the sanitizer RH:40,181; CSP `imgSrc` has no remote host `config/shield.ts:14` | closed |
| T-06-64 | Repudiation | import | mitigate | `page_image.import` audit row with host only PIC:91-97. Test: `page_images_import.spec.ts:49` | closed |
| T-06-65 | Tampering / Elevation | stored XSS on real data | mitigate | Owner walkthrough approved 2026-11-26 (`06-18-SUMMARY.md` Task 2) on top of the automated tests of T-06-31/44/49 | closed |
| T-06-66 | Information disclosure | drafts and images for learners | mitigate | Same walkthrough; functional tests `page_images.spec.ts:316,326`, `page_content_save.spec.ts:459,493` | closed |
| T-06-67 | Denial of service | sharp on the pod | mitigate | Lockfile check done (`bun.lock:520`); lazy import limits a broken binary to uploads (`page_image_service.ts:52`). Post-deploy upload check not yet possible: phase not deployed (see Operational follow-ups) | closed |
| T-06-68 | Tampering (data loss) | nightly purge in production | accept | AR-07 | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

No threat has the `transfer` disposition.

### Threat flags from the SUMMARY files

06-03, 06-05, 06-08, 06-09, 06-10, 06-11, 06-13 and 06-14 carry a `## Threat Flags` section; each says « None » and maps to registered threats. The other ten SUMMARY files have no such section. **Unregistered flags: none.**

### Test run of this audit

`node ace test unit functional` restricted to the 21 spec files cited above, private SQLite database: **255 passed (255)**, 2026-11-26. Browser specs were not rerun here (last run recorded in `06-VERIFICATION.md` and `06-18-SUMMARY.md`).

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-01 | T-06-09 | `course_image_uploads` has no user column (`database/migrations/1793800000003_*.ts`): course-scoped teaching material only, so no GDPR export or anonymisation change | plan 06-02 (owner) | 2026-11-26 |
| AR-02 | T-06-23 | The image purge writes a CLI log line per run (`commands/trash_purge.ts:43-52`), no audit row; same as the trash purge; course material, no personal data | plan 06-06 (owner) | 2026-11-26 |
| AR-03 | T-06-40 | Page row menu items are plain links; the target routes authorize with `CoursePolicy.edit` (T-06-36) | plan 06-10 (owner) | 2026-11-26 |
| AR-04 | T-06-43 | The page form does not filter editor HTML itself; the server sanitizes in `store` (T-06-31) and nothing is rendered from the form value | plan 06-11 (owner) | 2026-11-26 |
| AR-05 | T-06-51 | Seeded demo pages hold demo text only, no personal data | plan 06-13 (owner) | 2026-11-26 |
| AR-06 | T-06-59 | Highlighting cost is bounded by the 1 MB content cap; highlight.js is linear | plan 06-16 (owner) | 2026-11-26 |
| AR-07 | T-06-68 | Production purge covered by the 06-06 tests (T-06-22); first production run to be observed after deploy | plan 06-18 (owner) | 2026-11-26 |
| AR-08 | review IN-01 (T-06-55) | A course cap above a lowered platform cap blocks saves of the course settings form until the cap field is lowered. Availability of one form only; the effective cap is still `Math.min` | owner (06-REVIEW Resolution) | 2026-11-26 |
| AR-09 | review IN-02 (T-06-22) | On PostgreSQL the nightly purge can race a concurrent attach of an image staged more than 48 h ago: the saved page then shows a broken image. Theoretical, purge window only | owner (06-REVIEW Resolution) | 2026-11-26 |
| AR-10 | review IN-03 | Page-image blobs of a hard-deleted course are never purged. Storage leak, not exposure: the files stay admin-only through `/files/:id/download` | owner (06-REVIEW Resolution) | 2026-11-26 |
| AR-11 | review IN-04 (T-06-14) | SHA-256 dedup returns an existing global `fileId`, so a course editor can learn that identical image bytes already exist on the platform. No bytes leak: `canViewCourseImage` stays course-scoped | owner (06-REVIEW Resolution) | 2026-11-26 |
| AR-12 | review IN-05 (T-06-03) | A `div.ed-video` without a kept media child is dropped with its text (RH:186). Content loss on hostile or malformed markup only, fail-closed | owner (06-REVIEW Resolution) | 2026-11-26 |

*Accepted risks do not resurface in future audit runs.*

### Known limits recorded with the mitigations (not new risks)

- **T-06-34:** conflict detection compares to the second. `updatedAt` is optional on `PUT /contents/:contentId`; a caller that omits it gets no conflict check (the in-place editor always sends it).
- **T-06-60:** IPv4-compatible `::/96` and Teredo `2001::/32` are not in the block list. 06-REVIEW classed them as hardening with no known exploit from a Linux host.
- **WR-03 remainder:** the builder JSON create (`POST /modules/:moduleId/contents`) has no empty-body check for pages. It is sanitized and image-synced; pages are created through the page form.
- **CSP:** `scriptSrc` keeps `'unsafe-inline'` and `'unsafe-eval'` (pre-existing, `config/shield.ts:12`), so CSP is not a second line against stored XSS; the sanitizer on save and render is the control.

### Operational follow-ups (cannot be verified from the repository)

| Ref | Step | Source |
|-----|------|--------|
| T-06-08, T-06-34 | CI on PostgreSQL and MySQL: the fix commits (f178dd5, d2ccac7) are on origin/main and the owner reported CI green on 2026-11-26; not re-read from here (`gh` unauthenticated). Local runs are SQLite only | `06-VERIFICATION.md` human item 1 |
| T-06-13, T-06-67 | After deploy on the pod: build log lists `@img/sharp-linux-x64`, one upload returns a WebP, one import by address works. The deploy runs `npm i` from `package.json` (no shipped npm lockfile); exact pins fix the versions | `06-04-SUMMARY.md`, `06-18-SUMMARY.md` Post-deploy steps |
| T-06-08 | After deploy on MariaDB: `SHOW COLUMNS` shows MEDIUMTEXT for `content` and `description` | `06-VERIFICATION.md` human item 2 |
| T-06-68 / AR-07 | Observe the first nightly `trash:purge` run in production | plan 06-18 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-11-26 | 69 (62 mitigate, 7 accept, 0 transfer) | 69 | 0 | Claude (gsd-security-auditor), HEAD `631cd0a`, ASVS level 1 |

Review fixes confirmed in code during this audit: WR-01 (`lockedContent`, CCC:572-575, PCC:165-170), WR-02 (migration 0004 widens `description`), WR-03 (422 `empty` after image stripping, CCC:586; test `page_content_save.spec.ts:371`). `tests/functional/route_guard.spec.ts` guards the route table (public list, signed-in list, student and outsider teacher refused on every role route).

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-11-26 (code level; the operational follow-ups above remain for the owner)
