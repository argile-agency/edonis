import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { cn } from '~/lib/utils'

/** Large figure under a short label (admin page stat rows). The value stays an h3. */
export function StatCard({
  label,
  value,
  valueClassName,
}: {
  label: string
  value: ReactNode
  valueClassName?: string
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardDescription>{label}</CardDescription>
        <CardTitle className={cn('text-3xl', valueClassName)}>{value}</CardTitle>
      </CardHeader>
    </Card>
  )
}

/** Titled metric with a bold value, an optional header icon and extra content (caption, progress). */
export function MetricCard({
  title,
  value,
  valueClassName,
  icon: Icon,
  children,
}: {
  title: string
  value: ReactNode
  valueClassName?: string
  icon?: LucideIcon
  children?: ReactNode
}) {
  return (
    <Card>
      <CardHeader
        className={Icon ? 'flex flex-row items-center justify-between space-y-0 pb-2' : 'pb-3'}
      >
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
      </CardHeader>
      <CardContent>
        <div className={cn('text-2xl font-bold', valueClassName)}>{value}</div>
        {children}
      </CardContent>
    </Card>
  )
}
