import { ShowcaseSection } from './section-header'

const SWATCHES = [
  { name: 'Fond', token: '--background', className: 'bg-background' },
  { name: 'Carte', token: '--card', className: 'bg-card' },
  { name: 'Atténué', token: '--muted', className: 'bg-muted' },
  { name: 'Principal', token: '--primary', className: 'bg-primary' },
  { name: 'Secondaire', token: '--secondary', className: 'bg-secondary' },
  { name: 'Accent', token: '--accent', className: 'bg-accent' },
  { name: 'Succès', token: '--success', className: 'bg-success' },
  { name: 'Avertissement', token: '--warning', className: 'bg-warning' },
  { name: 'Danger', token: '--destructive', className: 'bg-destructive' },
  { name: 'Information', token: '--info', className: 'bg-info' },
]

export function ColoursSection() {
  return (
    <ShowcaseSection
      id="couleurs"
      title="Couleurs"
      intro="Une palette chaleureuse, avec un vert-bleu profond pour les actions principales."
      components="app.css :root / .dark"
    >
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {SWATCHES.map((swatch) => (
          <div key={swatch.token} className="space-y-2">
            <div className={`h-16 rounded-md border ${swatch.className}`} />
            <div>
              <p className="text-sm font-bold">{swatch.name}</p>
              <p className="text-sm font-mono text-muted-foreground">{swatch.token}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Les couleurs du texte des pages de cours sont présentées dans la section{' '}
        <a href="#pages-de-cours" className="text-primary underline underline-offset-4">
          Pages de cours riches
        </a>
        .
      </p>
    </ShowcaseSection>
  )
}
