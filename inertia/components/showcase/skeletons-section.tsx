import {
  Skeleton,
  SkeletonAvatar,
  SkeletonCard,
  SkeletonStats,
  SkeletonTable,
  SkeletonText,
} from '~/components/ui/skeleton'
import { ShowcaseSection, Specimen } from './section-header'

// Every Skeleton sub-export (D-14). The silhouettes are hidden from screen readers, the names are not.
export function SkeletonsSection() {
  return (
    <ShowcaseSection
      id="chargement"
      title="Chargement"
      intro="Pendant un chargement, une silhouette grise montre où le contenu va apparaître."
      components="Skeleton, SkeletonText, SkeletonAvatar, SkeletonCard, SkeletonStats, SkeletonTable"
    >
      <div className="max-w-3xl space-y-6">
        <div className="space-y-2">
          {/* Same shape as the page editor's loading stand-in, rebuilt so the showcase pulls no editor code */}
          <div aria-hidden="true">
            <Skeleton className="h-11 rounded-b-none rounded-t-lg" />
            <Skeleton className="h-32 rounded-t-none" />
          </div>
          <p className="text-sm text-muted-foreground">
            Utilisé à l'ouverture de l'éditeur de page.
          </p>
          <p className="text-sm font-mono text-muted-foreground">Skeleton</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <Specimen name="SkeletonText">
            <div aria-hidden="true" className="w-64">
              <SkeletonText />
            </div>
          </Specimen>
          <Specimen name="SkeletonAvatar">
            <div aria-hidden="true" className="flex gap-2">
              <SkeletonAvatar size="sm" />
              <SkeletonAvatar />
              <SkeletonAvatar size="lg" />
            </div>
          </Specimen>
          <Specimen name="SkeletonCard">
            <div aria-hidden="true" className="w-72">
              <SkeletonCard />
            </div>
          </Specimen>
          <Specimen name="SkeletonStats">
            <div aria-hidden="true" className="w-72">
              <SkeletonStats />
            </div>
          </Specimen>
        </div>
        <Specimen name="SkeletonTable">
          <div aria-hidden="true" className="w-full">
            <SkeletonTable rows={3} />
          </div>
        </Specimen>
      </div>
    </ShowcaseSection>
  )
}
