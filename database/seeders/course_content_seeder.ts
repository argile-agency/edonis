import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Course from '#models/course'
import CourseModule from '#models/course_module'
import CourseContent from '#models/course_content'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { unlink } from 'node:fs/promises'
import PageImageService from '#services/page_image_service'
import { syncPageImages } from '#services/page_image_attach_service'
import { sanitizeRich } from '../../app/helpers/rich_html.js'

// Idempotent: rows are matched by title within their course or section
const mod = (attrs: Partial<CourseModule> & { courseId: number; title: string }) =>
  CourseModule.updateOrCreate({ courseId: attrs.courseId, title: attrs.title }, attrs)
const item = (attrs: Partial<CourseContent> & { moduleId: number; title: string }) =>
  CourseContent.updateOrCreate({ moduleId: attrs.moduleId, title: attrs.title }, attrs)

/** A small platform image, stored like a teacher upload (WebP, staged for the course). */
async function demoImage(course: Course) {
  const { default: sharp } = await import('sharp')
  const src = app.tmpPath('seed-demo-image.png')
  const shapes =
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360">' +
    '<circle cx="180" cy="180" r="110" fill="#f5f0e6"/>' +
    '<rect x="330" y="90" width="220" height="180" rx="24" fill="#1d5f55"/></svg>'
  await sharp({ create: { width: 640, height: 360, channels: 3, background: '#2a8a7a' } })
    .composite([{ input: Buffer.from(shapes) }])
    .png()
    .toFile(src)
  try {
    return await new PageImageService().storeForCourse(course, src)
  } finally {
    await unlink(src).catch(() => {})
  }
}

/** Every element of the stored-HTML contract (UI-SPEC S8), as a welcome page. */
function welcomeHtml(image: { url: string; width: number; height: number }) {
  return `<h2>Bienvenue !</h2>
<p>Nous sommes ravis de vous accueillir dans ce cours. Au fil des semaines, vous allez acquérir des compétences <strong>essentielles</strong>, <em>concrètes</em> et <u>durables</u>. <s>Aucun prérequis</s> Un seul prérequis : la curiosité.</p>
<p style="text-align:center">Bonne découverte à toutes et à tous.</p>
<h3>Objectifs du cours</h3>
<ul><li><p>Comprendre les concepts fondamentaux</p><ul><li><p>Vocabulaire et notions clés</p></li></ul></li><li><p>Appliquer les connaissances à des cas pratiques</p></li></ul>
<ol><li><p>Lire chaque leçon</p></li><li><p>Faire les exercices</p></li><li><p>Rendre le devoir</p></li></ol>
<h4>Code couleur des consignes</h4>
<p><span class="ed-color-emphasis">essentiel</span>, <span class="ed-color-info">information</span>, <span class="ed-color-success">réussi</span>, <span class="ed-color-warning">à vérifier</span>, <span class="ed-color-danger">erreur</span>, <span class="ed-color-subtle">facultatif</span></p>
<p><mark class="ed-mark-emphasis">définition</mark> <mark class="ed-mark-info">rappel</mark> <mark class="ed-mark-success">bonne pratique</mark> <mark class="ed-mark-warning">piège</mark> <mark class="ed-mark-danger">à éviter</mark> <mark class="ed-mark-subtle">aparté</mark></p>
<h3>Calendrier</h3>
<table><thead><tr><th scope="col">Semaine</th><th scope="col">Thème</th></tr></thead><tbody><tr><td>1</td><td>Introduction</td></tr><tr><td>2–3</td><td>Concepts fondamentaux</td></tr><tr><td colspan="2">Projet final à rendre en semaine 4</td></tr></tbody></table>
<div class="ed-callout ed-callout-key" role="note" aria-label="À retenir"><p>Chaque module se termine par un court exercice.</p></div>
<div class="ed-callout ed-callout-warning" role="note" aria-label="Attention"><p>Les devoirs rendus en retard perdent des points.</p></div>
<div class="ed-callout ed-callout-example" role="note" aria-label="Exemple"><p>Un exercice type est proposé en fin de chapitre 1.</p></div>
<div class="ed-callout ed-callout-tip" role="note" aria-label="Conseil"><p>Prévoyez 30 minutes par leçon.</p></div>
<blockquote><p>« Apprendre, c'est découvrir ce que l'on sait déjà. »</p></blockquote>
<hr />
<h3>Un premier programme</h3>
<p>Tapez <code>node bonjour.js</code> pour lancer ce script :</p>
<pre><code class="language-javascript">const nom = 'Edonis'
console.log(\`Bonjour \${nom} !\`)</code></pre>
<p><img src="${image.url}" alt="Schéma d'organisation du cours : un cercle et un bloc sur fond vert" width="${image.width}" height="${image.height}" /></p>
<div class="ed-video"><iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="Vidéo de présentation du cours" allowfullscreen="true"></iframe></div>
<p>Pour aller plus loin, consultez <a href="https://developer.mozilla.org/fr/">la documentation MDN</a>.</p>`
}

export default class extends BaseSeeder {
  async run() {
    // Get the first published course
    const course = await Course.query().where('status', 'published').first()

    if (!course) {
      console.log('No published courses found. Please run course seeder first.')
      return
    }

    console.log(`Adding content to course: ${course.title}`)

    // Module 1: Introduction
    const module1 = await mod({
      courseId: course.id,
      title: 'Introduction au cours',
      description: 'Découvrez les objectifs et la structure du cours',
      order: 1,
      isPublished: true,
      estimatedTime: 30,
    })

    const image = await demoImage(course)
    const demo = sanitizeRich(welcomeHtml(image), 'page', 'save')
    if (demo.removed.length > 0) throw new Error(`Demo page drifted: ${demo.removed.join(', ')}`)
    const welcome = await item({
      moduleId: module1.id,
      contentType: 'page',
      title: 'Bienvenue dans le cours',
      description: 'Présentation générale du cours et de ses objectifs',
      content: demo.html,
      order: 1,
      isPublished: true,
      completionType: 'view',
      estimatedTime: 10,
    })

    await item({
      moduleId: module1.id,
      contentType: 'video',
      title: 'Vidéo de présentation',
      description: "Vidéo d'introduction par l'instructeur",
      externalUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      order: 2,
      isPublished: true,
      completionType: 'view',
      estimatedTime: 15,
    })

    await item({
      moduleId: module1.id,
      contentType: 'file',
      title: 'Plan du cours (PDF)',
      description: 'Téléchargez le plan détaillé du cours',
      fileUrl: '/files/course-plan.pdf',
      fileName: 'course-plan.pdf',
      order: 3,
      isPublished: true,
      completionType: 'manual',
      estimatedTime: 5,
    })

    // Attach the image to the page, as a teacher save would (D-16)
    await db.transaction(async (trx) => {
      welcome.useTransaction(trx)
      const synced = await syncPageImages(trx, welcome, course.id, demo.html)
      if (synced.html !== demo.html) await welcome.merge({ content: synced.html }).save()
    })

    // Legacy content stored raw (D-20): the render test proves nothing in it runs.
    // Kept off production so the public demo does not show it.
    if (!app.inProduction) {
      await item({
        moduleId: module1.id,
        contentType: 'page',
        title: 'Test de sécurité',
        content:
          '<p>Texte sûr</p><script>window.__xss=1</script><img src="x" onerror="window.__xss=2">' +
          '<a href="javascript:window.__xss=3">lien</a>',
        order: 4,
        isPublished: true,
        completionType: 'manual',
      })
    }

    // Module 2: Concepts fondamentaux
    const module2 = await mod({
      courseId: course.id,
      title: 'Concepts fondamentaux',
      description: 'Apprenez les bases essentielles',
      order: 2,
      isPublished: true,
      estimatedTime: 120,
    })

    // Sous-module 2.1
    const subModule2Chapter1 = await mod({
      courseId: course.id,
      parentId: module2.id,
      title: 'Chapitre 1: Les bases',
      description: 'Premiers pas avec les concepts de base',
      order: 1,
      isPublished: true,
      estimatedTime: 60,
    })

    await item({
      moduleId: subModule2Chapter1.id,
      contentType: 'page',
      title: 'Leçon 1: Introduction aux concepts',
      description: 'Découvrez les concepts de base',
      content: `
        <h1>Les concepts fondamentaux</h1>
        <p>Dans cette leçon, nous allons explorer les concepts de base qui constituent la fondation de tout le cours.</p>

        <h2>Concept 1: Les fondations</h2>
        <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</p>

        <h2>Concept 2: Les principes</h2>
        <p>Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.</p>

        <h2>Points clés à retenir</h2>
        <ul>
          <li>Point important numéro 1</li>
          <li>Point important numéro 2</li>
          <li>Point important numéro 3</li>
        </ul>
      `,
      order: 1,
      isPublished: true,
      completionRequired: true,
      completionType: 'view',
      estimatedTime: 20,
    })

    await item({
      moduleId: subModule2Chapter1.id,
      contentType: 'video',
      title: 'Vidéo explicative',
      description: 'Explication détaillée en vidéo',
      externalUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      order: 2,
      isPublished: true,
      completionRequired: true,
      completionType: 'view',
      estimatedTime: 25,
    })

    await item({
      moduleId: subModule2Chapter1.id,
      contentType: 'link',
      title: 'Ressources complémentaires',
      description: 'Articles et documentation externe',
      externalUrl: 'https://developer.mozilla.org/fr/',
      order: 3,
      isPublished: true,
      completionType: 'manual',
      estimatedTime: 15,
    })

    // Sous-module 2.2
    const subModule2Chapter2 = await mod({
      courseId: course.id,
      parentId: module2.id,
      title: 'Chapitre 2: Applications pratiques',
      description: 'Mettez en pratique ce que vous avez appris',
      order: 2,
      isPublished: true,
      estimatedTime: 60,
    })

    await item({
      moduleId: subModule2Chapter2.id,
      contentType: 'page',
      title: 'Leçon 2: Exercices pratiques',
      description: 'Exercices pour mettre en pratique',
      content: `
        <h1>Exercices pratiques</h1>
        <p>Il est temps de mettre en pratique ce que vous avez appris dans les leçons précédentes.</p>

        <h2>Exercice 1</h2>
        <p>Réalisez la tâche suivante en appliquant les concepts appris...</p>

        <h2>Exercice 2</h2>
        <p>Créez un exemple pratique qui démontre votre compréhension...</p>

        <h2>Correction</h2>
        <p>Vous trouverez la correction dans la prochaine section.</p>
      `,
      order: 1,
      isPublished: true,
      completionRequired: true,
      completionType: 'view',
      estimatedTime: 30,
    })

    await item({
      moduleId: subModule2Chapter2.id,
      contentType: 'assignment',
      title: 'Devoir 1: Premier projet',
      description: 'Soumettez votre premier projet pratique',
      content: `
        <h1>Instructions du devoir</h1>
        <p>Créez un projet qui démontre votre compréhension des concepts suivants:</p>
        <ul>
          <li>Concept 1</li>
          <li>Concept 2</li>
          <li>Concept 3</li>
        </ul>
        <p><strong>Date limite:</strong> 2 semaines après le début du cours</p>
        <p><strong>Points:</strong> 100</p>
      `,
      order: 2,
      isPublished: true,
      completionRequired: true,
      completionType: 'submit',
      maxPoints: 100,
      estimatedTime: 120,
    })

    // Module 3: Concepts avancés
    const module3 = await mod({
      courseId: course.id,
      title: 'Concepts avancés',
      description: 'Approfondissez vos connaissances',
      order: 3,
      isPublished: true,
      estimatedTime: 180,
    })

    await item({
      moduleId: module3.id,
      contentType: 'page',
      title: 'Techniques avancées',
      description: 'Explorez des techniques plus poussées',
      content: `
        <h1>Techniques avancées</h1>
        <p>Maintenant que vous maîtrisez les bases, explorons des techniques plus avancées.</p>

        <h2>Technique 1: Optimisation</h2>
        <p>Apprenez à optimiser vos processus pour une meilleure efficacité.</p>

        <h2>Technique 2: Cas complexes</h2>
        <p>Découvrez comment gérer des situations complexes.</p>
      `,
      order: 1,
      isPublished: true,
      completionType: 'view',
      estimatedTime: 45,
    })

    await item({
      moduleId: module3.id,
      contentType: 'quiz',
      title: 'Quiz final',
      description: 'Testez vos connaissances',
      content: 'Quiz interactif (à implémenter)',
      order: 2,
      isPublished: true,
      completionRequired: true,
      completionType: 'grade',
      maxPoints: 50,
      estimatedTime: 30,
    })

    // Module 4: Conclusion (draft)
    const module4 = await mod({
      courseId: course.id,
      title: 'Conclusion et projet final',
      description: 'Projet de fin de cours',
      order: 4,
      isPublished: false,
      estimatedTime: 240,
    })

    await item({
      moduleId: module4.id,
      contentType: 'page',
      title: 'Instructions du projet final',
      description: 'Détails du projet final',
      content: `
        <h1>Projet final</h1>
        <p>Le projet final est l'occasion de démontrer toutes les compétences acquises.</p>
      `,
      order: 1,
      isPublished: false,
      completionType: 'submit',
      estimatedTime: 240,
    })

    console.log('✅ Course content seeded successfully!')
    console.log(`   - Created 4 modules with sub-modules`)
    console.log(
      `   - Created the content items, including a demo page with every formatting element`
    )
    console.log(`   - Mix of published and draft content`)
  }
}
