import type { ReactNode } from 'react'
import { Link } from '@inertiajs/react'
import type { LucideIcon } from 'lucide-react'
import { Card, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'

type ActionCardTone = 'primary' | 'info' | 'success' | 'warning' | 'destructive'

// Full class strings (no template) so Tailwind's scanner sees them.
const TONES: Record<ActionCardTone, { square: string; icon: string }> = {
  primary: { square: 'bg-primary/10', icon: 'text-primary' },
  info: { square: 'bg-info/10', icon: 'text-info' },
  success: { square: 'bg-success/10', icon: 'text-success' },
  warning: { square: 'bg-warning/10', icon: 'text-warning-strong' },
  destructive: { square: 'bg-destructive/10', icon: 'text-destructive' },
}

interface ActionCardProps {
  href: string
  icon: LucideIcon
  /** Theme tone of the icon square and icon (e.g. `info`); follows light and dark through the tokens. */
  tone: ActionCardTone
  title: string
  description: ReactNode
}

/** Dashboard quick link: a clickable card with a tinted icon, a title and a description. */
export function ActionCard({ href, icon: Icon, tone, title, description }: ActionCardProps) {
  const t = TONES[tone]
  return (
    <Link href={href}>
      <Card variant="interactive" className="h-full">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className={`h-12 w-12 ${t.square} rounded-lg flex items-center justify-center`}>
              <Icon className={`h-6 w-6 ${t.icon}`} aria-hidden="true" />
            </div>
            <div>
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>
    </Link>
  )
}
