import { CALLOUTS, PALETTE_KEYS } from './rich_html.js'

/**
 * Fixed rich-page sample for the « Pages de cours riches » section of /showcase (Phase 3.1
 * D-05.1). It goes through sanitizeRich(…, 'page', 'render') like a learner page; the unit spec
 * asserts nothing is removed.
 */

// Typed records: a new callout or palette key is a typecheck error until it gets its French text (D-06).
const CALLOUT_TEXT: Record<keyof typeof CALLOUTS, string> = {
  key: "Une boucle a toujours une condition d'arrêt.",
  warning: "Sans condition d'arrêt, la boucle tourne à l'infini et bloque la page.",
  example: 'Afficher les nombres de 1 à 5 dans la console.',
  tip: "Choisissez la boucle for quand vous connaissez le nombre de tours à l'avance.",
}

const PALETTE_LABELS: Record<(typeof PALETTE_KEYS)[number], string> = {
  emphasis: 'Mise en avant',
  info: 'Info',
  success: 'Succès',
  warning: 'Attention',
  danger: 'Danger',
  subtle: 'Discret',
}

const callouts = Object.entries(CALLOUTS)
  .map(
    ([key, name]) =>
      `<div class="ed-callout ed-callout-${key}" role="note" aria-label="${name}"><p>${CALLOUT_TEXT[key as keyof typeof CALLOUTS]}</p></div>`
  )
  .join('\n')

const colours = PALETTE_KEYS.map(
  (key) => `<span class="ed-color-${key}">${PALETTE_LABELS[key]}</span>`
).join(', ')

const marks = PALETTE_KEYS.map(
  (key) => `<mark class="ed-mark-${key}">${PALETTE_LABELS[key]}</mark>`
).join(' ')

export const SHOWCASE_PAGE_HTML = `<h3>Répéter une action avec une boucle</h3>
<p>Une boucle exécute le <strong>même bloc de code</strong> plusieurs fois. Elle évite de <span class="ed-color-emphasis">copier-coller une instruction</span> et rend le programme <mark class="ed-mark-info">plus court</mark>.</p>
${callouts}
<h4>Le code</h4>
<pre><code class="language-javascript">for (let i = 1; i &lt;= 5; i++) {
  console.log(i) // affiche 1, 2, 3, 4, 5
}</code></pre>
<h4>Quelle boucle choisir ?</h4>
<table><thead><tr><th scope="col">Boucle</th><th scope="col">Quand l'utiliser</th></tr></thead><tbody><tr><td>for</td><td>Nombre de tours connu</td></tr><tr><td>while</td><td>Tant qu'une condition est vraie</td></tr><tr><td>for…of</td><td>Parcourir une liste</td></tr></tbody></table>
<p>Les couleurs du texte : ${colours}</p>
<p>Les surlignages : ${marks}</p>
<blockquote><p>Programmer, c'est d'abord découper un problème en petites étapes.</p></blockquote>
<p><a href="https://developer.mozilla.org/fr/docs/Web/JavaScript/Guide/Loops_and_iteration">Le guide des boucles sur MDN</a></p>`
