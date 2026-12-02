import type { ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Badge } from '~/components/ui/badge'

type StatusBadgeProps = {
  /**
   * - `draft`: an unpublished item in the course plan (« Brouillon »).
   * - `hidden`: a section nested too deep to be shown to learners.
   * - `due-soon`: a deadline 3 days away or less (« Aujourd'hui », « Dans 2 jours »).
   * - `due-later`: a deadline more than 3 days away.
   */
  variant: 'draft' | 'hidden' | 'due-soon' | 'due-later'
  children: ReactNode
}

/** Edonis status label; the text stays inside the element that carries the classes. */
export function StatusBadge({ variant, children }: StatusBadgeProps) {
  switch (variant) {
    case 'draft':
      return <Badge variant="soft-warning">{children}</Badge>
    case 'hidden':
      return <Badge variant="soft-accent">{children}</Badge>
    case 'due-soon':
      // D-15: tint, border and icon carry the warning; the text stays text-foreground (contrast).
      return (
        <Badge
          variant="outline"
          className="bg-warning/10 border-warning"
          icon={<AlertTriangle className="h-3 w-3" aria-hidden="true" />}
        >
          {children}
        </Badge>
      )
    case 'due-later':
      return <Badge variant="outline">{children}</Badge>
  }
}
