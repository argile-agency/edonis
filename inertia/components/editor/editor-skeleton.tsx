import { Skeleton } from '~/components/ui/skeleton'
import type { EditorVariant } from './extensions'

// SSR and lazy-load stand-in with the editor's size (UI-SPEC S5 « SSR »): no layout shift on mount.
export default function EditorSkeleton({ variant = 'full' }: { variant?: EditorVariant }) {
  return (
    <div className="rounded-lg border bg-card">
      <Skeleton className="h-11 rounded-b-none rounded-t-lg" />
      <div className={variant === 'full' ? 'min-h-[320px]' : 'min-h-[120px]'} />
    </div>
  )
}
