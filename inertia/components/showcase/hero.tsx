import { Link } from '@inertiajs/react'
import { Button } from '~/components/ui/button'

const SECTIONS = [
  { id: 'pages-de-cours', label: 'Pages de cours' },
  { id: 'accessibilite', label: 'Accessibilité' },
  { id: 'tableaux-de-bord', label: 'Tableaux de bord' },
  { id: 'couleurs', label: 'Couleurs' },
  { id: 'boutons', label: 'Boutons' },
  { id: 'formulaires', label: 'Formulaires' },
  { id: 'badges', label: 'Badges' },
  { id: 'alertes', label: 'Alertes' },
  { id: 'avatars', label: 'Avatars' },
  { id: 'cartes', label: 'Cartes' },
  { id: 'chargement', label: 'Chargement' },
]

export function Hero() {
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold">Le design system d'Edonis</h1>
      <p className="max-w-3xl text-base text-muted-foreground">
        Les écrans que vos enseignants et vos apprenants utilisent chaque jour, rendus ici avec les
        vrais composants d'Edonis et des données d'exemple.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild className="font-bold">
          <a href="#pages-de-cours">Voir une page de cours</a>
        </Button>
        <Button variant="outline" asChild className="font-normal">
          <Link href="/contact">Nous contacter</Link>
        </Button>
      </div>
      <nav aria-label="Sections de la page">
        <ul className="flex flex-wrap gap-2">
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <Button variant="ghost" size="sm" asChild>
                <a href={`#${section.id}`}>{section.label}</a>
              </Button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
