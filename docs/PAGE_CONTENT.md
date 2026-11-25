# Page content and media

Teachers write course pages in a rich editor, either from the course builder (« Contenu » → « Page ») or directly on the learner view (`/courses/:id/learn`) with « Mode d'édition » on. This page describes what a page can contain, how the platform cleans it, and how images and videos are stored.

## Allowed formatting

The editor can only produce the formatting below. The same list is enforced by the server, so pasted or hand-written HTML cannot add anything else.

- **Headings** of level 2, 3 and 4. Level 1 is reserved for the page title; a pasted level 1 heading becomes a level 2.
- **Text**: bold, italic, underline, strikethrough, inline code, line breaks, centred or right-aligned paragraphs and headings.
- **Colours**: a palette of six named colours (emphasis, information, success, warning, danger, subtle) for text, and the same six as highlights. Colours come from the theme, so they stay readable in light and dark mode. Free colours (`style="color: …"`) are not kept.
- **Lists**: bulleted and numbered, nested.
- **Blocks**: quotations, horizontal rules, tables with a header row and merged cells, and four callouts (« À retenir », « Attention », « Exemple », « Conseil »), announced to screen readers as notes.
- **Code blocks** with a language picker (JavaScript, Python, SQL, HTML and others, or « Texte brut »). Code blocks can be reached with the keyboard. Code is coloured by language (keywords, strings, numbers, names, comments) with the same palette colours in light and dark mode; « Texte brut » stays uncoloured. The colours are added in the editor and when the page is displayed, never saved: the stored HTML keeps only the `language-*` class, and learners download no highlighting script.
- **Links**: `https`, `http`, `mailto` and platform paths (`/courses/…`).
- **Images** uploaded to the platform (see below).
- **Videos** from YouTube and Vimeo (see below).

Teachers who prefer HTML can switch to « Source HTML » in the toolbar. The same rules apply to what they type there.

## Cleaning on save and on display

Page HTML is cleaned twice, with the same rules:

- **On save**, anything outside the list above is removed (scripts, event attributes such as `onerror`, `javascript:` links, unknown tags, styles, foreign images). The save still succeeds, and the teacher sees what was removed, for example « 3 éléments retirés : balise script, attribut onerror, lien javascript: ». The editor then shows the cleaned version.
- **On display**, the learner view cleans the stored HTML again. Pages written before this editor existed are not migrated: they are cleaned when displayed, and stored clean the next time a teacher saves them.

## Page descriptions

A page's « Description » (page form, « Généraux ») uses a smaller version of the same editor: headings, text formatting, colours, lists, quotations, links and « Source HTML ». It has no images, videos, tables, code blocks, callouts or horizontal rules, and the server removes them, with scripts, event attributes and `javascript:` links, every time a description is saved. When « Afficher la description sur la page de cours » is on, the description appears formatted under the page title in the course outline; it also appears in the page header on `/learn`. Both are cleaned again on display. The details panel of the course builder shows a page's description read-only: edit it with « Modifier dans les paramètres ». Descriptions written as plain text before this change are kept, but their line breaks now merge into one paragraph. Other content types keep a plain-text description.

## Videos

A video is added by pasting its address in the « Vidéo » dialog.

- **YouTube** links become `youtube-nocookie.com` players, which do not set tracking cookies before playback.
- **Vimeo** links become `player.vimeo.com` players with `dnt=1` (do not track) added on display.
- Any other address is inserted as a plain link. The content security policy only allows player frames from these two hosts.

The « Vidéo » content type follows the same rule: YouTube and Vimeo addresses play in the page, any other address shows a card « Cette vidéo s'ouvre sur un autre site. » with a link.

## Images

### Accepted files

JPG, PNG, WebP and GIF (animated GIFs are kept). SVG is refused, because an SVG file can carry scripts; export it as PNG or WebP first. Every image needs alternative text, or must be marked « Image décorative ».

### Size cap

An administrator sets the largest image a teacher can add, between 1 and 20 Mo (default 5 Mo), in `/admin/settings` → « Fichiers ». The cap applies to the file as uploaded, before optimisation.

The cap has two levels, as in Moodle. A course editor can set a lower cap for one course in the course settings (`/courses/:id/edit`, « Taille maximale des images (Mo) »); empty means the platform cap, and a value above the platform cap is refused. The cap that applies is the lower of the two: if an administrator later lowers the platform cap below a course value, the platform cap applies to that course without the course setting being rewritten.

### Optimisation

Every uploaded image is re-encoded on the server:

- resized to at most 2000 px on its longest side (smaller images are not enlarged);
- rotated according to its camera orientation;
- converted to **WebP**;
- stripped of its metadata (EXIF, including GPS position, camera model and dates).

A phone photo of several megabytes usually ends up at a few hundred kilobytes, and no personal data leaves the teacher's device through the image.

### Images from an address

The « Depuis une adresse » tab of the image dialog copies a public image onto the platform: the server downloads it once, then it goes through the same checks and optimisation as an upload. Pages never point at the original site, so learners' browsers do not contact it (no tracking) and the image stays visible if the site removes it. The download is refused for internal addresses (loopback, private networks, link-local such as the cloud metadata address `169.254.169.254`, and their IPv6 and encoded forms), including through redirects; only `http`/`https` on ports 80 and 443 are accepted, with at most 3 redirects, 10 seconds and the size cap. The server needs outbound HTTP(S) access for this to work; when it has none, imports fail with « Impossible de récupérer l'image » and uploads keep working.

### Storage and access

Images are stored with the other course files, outside the web root, and deduplicated: the same image uploaded twice is stored once. They are served at `/courses/:id/images/:fileId` only to people who can see the course content that uses them (and to the course staff while editing).

An image belongs to the course it was uploaded in. Pasting the address of another course's image into a page does not work: the image is removed on save and reported as « image non autorisée ».

### Unused images and the 48 h purge

An image uploaded while editing stays unattached until the page is saved. If the page is never saved, or the image is removed from the page, the image is deleted after **48 h** by the nightly purge, the same job that empties expired course trash:

```bash
cd build && node ace trash:purge            # run once a night
cd build && node ace trash:purge --dry-run  # preview, deletes nothing
```

Example crontab line (3 AM every night):

```cron
0 3 * * * cd /path/to/edonis/build && node ace trash:purge >> /var/log/edonis-purge.log 2>&1
```

Without the cron job, unused images are never deleted; they only take disk space. See also `docs/DEPLOYMENT_TROUBLESHOOTING.md` (« Nightly trash purge »).

### Images from older pages

Images in older pages that point outside the platform image store, such as `/uploads/…` paths or external web addresses, are not displayed any more: the display cleaning removes them. Re-add them through the « Image » button so they are optimised and access-checked like any other image.

## Pasting from other editors

Pasting keeps the structure (headings, lists, bold, italic, links, tables) and drops fonts, sizes and colours.

- **Google Docs** and **Word Online** keep their lists.
- **Word desktop** (Windows and macOS) pastes lists as plain paragraphs, because it does not send real list markup. Re-apply the list with the toolbar after pasting.
