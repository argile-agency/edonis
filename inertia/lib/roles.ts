import type { BadgeProps } from '~/components/ui/badge'

type BadgeVariant = NonNullable<BadgeProps['variant']>

const LABELS: Record<string, string> = {
  admin: 'Administrateur',
  manager: 'Gestionnaire',
  teacher: 'Enseignant',
  student: 'Apprenant',
}

const VARIANTS: Record<string, BadgeVariant> = {
  admin: 'admin',
  manager: 'manager',
  teacher: 'teacher',
  student: 'student',
}

/** French label of a role slug (S-3); DB role names are English. */
export function roleLabel(slug: string): string {
  return LABELS[slug] ?? 'Invité'
}

/** Badge variant of a role slug (S-3). */
export function roleBadgeVariant(slug: string): BadgeVariant {
  return VARIANTS[slug] ?? 'outline'
}
