import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

import { Card, CardContent } from '~/components/ui/card'
import { cn } from '~/lib/utils'

/** Centred card shown when a list is empty: icon, h3 title, explanation and an optional action. */
export function EmptyState({
  icon: Icon,
  iconClassName,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  iconClassName?: string
  title: string
  description: ReactNode
  action?: ReactNode
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12">
        <Icon className={cn('h-12 w-12', iconClassName ?? 'text-muted-foreground', 'mb-4')} />
        <h3 className="text-lg font-semibold mb-2">{title}</h3>
        <p className={cn('text-muted-foreground text-center', action && 'mb-4')}>{description}</p>
        {action}
      </CardContent>
    </Card>
  )
}
