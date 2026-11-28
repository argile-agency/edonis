import type { ReactNode } from 'react'
import { Link } from '@inertiajs/react'
import type { LucideIcon } from 'lucide-react'
import { Card, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { cn } from '~/lib/utils'

interface ActionCardProps {
  href: string
  icon: LucideIcon
  /** Background classes of the icon square, passed verbatim (e.g. `bg-blue-100 dark:bg-blue-900`). */
  tintClassName: string
  /** Colour classes of the icon (e.g. `text-blue-600 dark:text-blue-400`). */
  iconClassName: string
  title: string
  description: ReactNode
}

/** Dashboard quick link: a clickable card with a tinted icon, a title and a description. */
export function ActionCard({
  href,
  icon: Icon,
  tintClassName,
  iconClassName,
  title,
  description,
}: ActionCardProps) {
  return (
    <Link href={href}>
      <Card className="hover:shadow-md transition cursor-pointer h-full">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div
              className={cn(
                'h-12 w-12',
                tintClassName,
                'rounded-lg flex items-center justify-center'
              )}
            >
              <Icon className={cn('h-6 w-6', iconClassName)} />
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
