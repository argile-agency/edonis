import { Avatar, AvatarFallback } from '~/components/ui/avatar'
import { ShowcaseSection } from './section-header'

// Initials only: the CSP blocks external images.
export function AvatarsSection() {
  return (
    <ShowcaseSection
      id="avatars"
      title="Avatars"
      intro="Les initiales remplacent la photo quand il n'y en a pas."
      components="Avatar, AvatarFallback"
    >
      <div className="flex flex-wrap items-center gap-6">
        <div className="flex items-center gap-2">
          <Avatar size="sm">
            <AvatarFallback>AD</AvatarFallback>
          </Avatar>
          <span className="text-sm">Amina Diallo</span>
        </div>
        <div className="flex items-center gap-2">
          <Avatar size="default">
            <AvatarFallback>JM</AvatarFallback>
          </Avatar>
          <span className="text-sm">Jules Martin</span>
        </div>
        <div className="flex items-center gap-2">
          <Avatar size="2xl">
            <AvatarFallback>LB</AvatarFallback>
          </Avatar>
          <span className="text-sm">Léa Bernard</span>
        </div>
      </div>
    </ShowcaseSection>
  )
}
