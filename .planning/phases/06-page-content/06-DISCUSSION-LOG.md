# Phase 6: Page Content - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-11-24
**Phase:** 06-page-content
**Areas discussed:** Où on rédige la page, Mise en forme permise, Images : envoi et URL, Mode source et nettoyage
**Todos folded:** HTML des activités (2026-11-17), Vidéos et CSP (2026-11-03)

---

## Où on rédige la page

| Option | Description | Selected |
|--------|-------------|----------|
| Sur place dans /learn | Edit mode turns the shown page into the editor | ✓ |
| Page d'édition dédiée | /courses/:id/contents/:cid/edit, Moodle-like | |
| Panneau depuis le plan | Side panel from the builder row | |

| Option | Description | Selected |
|--------|-------------|----------|
| Auto + indicateur | Autosave after a typing pause | |
| Bouton « Enregistrer » | Explicit save, leave alert | ✓ |

**Notes:** « Je suis pour l'auto-enregistrement seulement s'il y a un moyen pour l'utilisateur de revenir à des versions précédentes […] On va rester dans un premier temps sur le bouton enregistrer […] Je suis preneur de tes avis et conseils là-dessus. » Claude advised: autosave goes with revisions (v1.1); v0.1 safety nets are undo/redo, « Annuler les modifications », leave guard, optional local draft recovery.

| Option | Description | Selected |
|--------|-------------|----------|
| Titre seul, puis éditeur | Dialog asks only the title | ✓ (then reworked) |
| Éditeur dans la fenêtre | Rich editor inside the dialog | |

**Notes:** Owner wants a Moodle-like chooser of content and activity types, and shared two Moodle screenshots (chooser, « Ajout Page » form).

| Option | Description | Selected |
|--------|-------------|----------|
| Formulaire + sur place | Moodle form to create; body edited in place on /learn; « Paramètres » reopens the form | ✓ |
| Tout dans le formulaire | Create and edit through the form only | |
| Tout sur place | Name only, then write in /learn | |

Form sections kept (multi): Description + affichage ✓, Disponibilité ✓, Achèvement ✓, Notification aux inscrits ✗.

---

## Mise en forme permise

| Question | Options | Selected |
|----------|---------|----------|
| Couleurs | Palette du thème / Couleurs libres / Aucune | Palette du thème |
| Encadrés | Oui 3-4 types / Non | Oui 3-4 types |
| Outils (multi) | Alignement, Surlignage, Citation + ligne, Taille de police libre | Alignement, Surlignage, Citation + ligne |

---

## Images : envoi et URL

| Question | Options | Selected |
|----------|---------|----------|
| Image par URL | Copier sur le serveur / Ouvrir la CSP aux https / Envoi seul | Copier sur le serveur |
| Limites | 5 Mo JPG/PNG/WebP/GIF / 10 Mo | 5 Mo |
| Vidéos | YouTube + Vimeo / + fichier vidéo | YouTube + Vimeo |

**Notes:** Owner asked how Moodle handles editor uploads; Claude explained moodledata filedir (SHA-1 dedup), `files` table, draft area then `@@PLUGINFILE@@` rewrite on save, `pluginfile.php` access check, cron cleanup of drafts, and that Moodle hotlinks external images. « le plus petit, le mieux, avec un maximum de politique d'optimisation […] un champ éditable au niveau du cours et au niveau de la plateforme, comme c'est le cas dans Moodle. » Video upload, S3/external storage and migration: Phase 7.

| Question | Options | Selected |
|----------|---------|----------|
| Plafond | Plateforme + cours / Plateforme seule | Plateforme + cours (« à mentionner dans la documentation ») |
| Optimiser | Redimensionner + WebP / Stocker tel quel | Redimensionner + WebP (« documenter […] mis en avant dans les arguments du LMS ») |
| Orphelines | Purge planifiée 48 h / Les garder | Purge planifiée (« à documenter ») |
| Note to update | edonis-website / doc LMS / les deux | Free text: « the README first. et docs/ si besoin aussi » |

---

## Mode source et nettoyage

| Question | Options | Selected |
|----------|---------|----------|
| Nettoyage | Nettoyer + signaler / En silence / Refuser | Nettoyer + signaler |
| Code | Avec coloration / Sans | Avec coloration |
| Existant | Nettoyer à l'ouverture / Migration en masse | Nettoyer à l'ouverture |
| Coller | Garder la structure / Texte brut | Garder la structure |

---

## Claude's Discretion

- Local draft recovery, palette names and colours, callout icons, toolbar layout, chooser copy, form route naming, Tiptap extensions and code highlighting library.

## Deferred Ideas

- Autosave + revisions (v1.1), chooser favourites/search/store, content-change notifications, Apparence/Tags sections, S3/external storage and video upload (Phase 7), per-activity size cap.
