import { Film } from 'lucide-react'
import { ShowcaseSection } from './section-header'

export function RichPageSection({ samplePage }: { samplePage: string }) {
  return (
    <ShowcaseSection
      id="pages-de-cours"
      title="Pages de cours riches"
      intro="Vos enseignants mettent en forme leurs pages comme dans un traitement de texte : titres, encadrés, couleurs, code et tableaux. Les apprenants voient exactement ceci."
      components=".ed-content, .ed-callout-*, .ed-color-*, .ed-mark-*, .ed-table, highlight.js"
    >
      <div
        role="region"
        aria-label="Extrait d'une page de cours"
        className="max-w-3xl rounded-lg border bg-background p-6 md:p-8"
      >
        {/* Server-sanitized by sanitizeRich, same render as learn.tsx */}
        <div className="ed-content" dangerouslySetInnerHTML={{ __html: samplePage }} />
        {/* React placeholder, never an iframe: no third-party request on a public page */}
        <div className="ed-content">
          <div className="ed-video flex flex-col items-center justify-center gap-2 bg-muted text-muted-foreground">
            <Film className="h-8 w-8" aria-hidden="true" />
            <p className="text-sm">Vidéo YouTube ou Vimeo intégrée ici</p>
          </div>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        L'extrait suit le thème du site : essayez le thème sombre dans la section{' '}
        <a href="#accessibilite" className="underline underline-offset-4">
          Accessibilité et thèmes
        </a>
        .
      </p>
    </ShowcaseSection>
  )
}
