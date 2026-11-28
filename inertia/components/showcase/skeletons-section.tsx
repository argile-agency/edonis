import { Skeleton } from '~/components/ui/skeleton'
import { ShowcaseSection } from './section-header'

// Same shape as the page editor's loading stand-in, rebuilt here so the showcase pulls no editor code.
export function SkeletonsSection() {
  return (
    <ShowcaseSection
      id="chargement"
      title="Chargement"
      intro="Pendant un chargement, une silhouette grise montre où le contenu va apparaître."
      components="Skeleton"
    >
      <div className="max-w-3xl space-y-2">
        <div aria-hidden="true">
          <Skeleton className="h-11 rounded-b-none rounded-t-lg" />
          <Skeleton className="h-32 rounded-t-none" />
        </div>
        <p className="text-sm text-muted-foreground">Utilisé à l'ouverture de l'éditeur de page.</p>
      </div>
    </ShowcaseSection>
  )
}
