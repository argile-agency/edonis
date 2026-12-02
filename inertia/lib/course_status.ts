import type { BadgeProps } from '~/components/ui/badge'

type BadgeVariant = NonNullable<BadgeProps['variant']>

const LABELS: Record<string, string> = {
  draft: 'Brouillon',
  published: 'Publié',
  archived: 'Archivé',
}

const VARIANTS: Record<string, BadgeVariant> = {
  draft: 'soft-warning',
  published: 'soft-success',
  archived: 'secondary',
}

/** French label of a course status; unknown statuses are shown as is. */
export function courseStatusLabel(status: string): string {
  return LABELS[status] ?? status
}

/** Badge variant of a course status (S-1). */
export function courseStatusVariant(status: string): BadgeVariant {
  return VARIANTS[status] ?? 'outline'
}
