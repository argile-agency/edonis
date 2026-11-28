import { Avatar, AvatarFallback, AvatarGroup } from '~/components/ui/avatar'
import { ShowcaseSection, Specimen, SpecimenRow } from './section-header'

const SIZES = [
  { size: 'xs', initials: 'AD' },
  { size: 'sm', initials: 'JM' },
  { size: 'default', initials: 'LB' },
  { size: 'lg', initials: 'TN' },
  { size: 'xl', initials: 'SK' },
  { size: '2xl', initials: 'CR' },
] as const

// Initials only: the CSP blocks external images. Every kept size, status and AvatarGroup (D-14); status is back since 3.2 spells it out for screen readers.
export function AvatarsSection() {
  return (
    <ShowcaseSection
      id="avatars"
      title="Avatars"
      intro="Les initiales remplacent la photo quand il n'y en a pas."
      components="Avatar, AvatarFallback, AvatarGroup"
    >
      <div className="space-y-6">
        <SpecimenRow title="Tailles">
          {SIZES.map(({ size, initials }) => (
            <Specimen key={size} name={size}>
              <Avatar size={size}>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            </Specimen>
          ))}
        </SpecimenRow>
        <SpecimenRow title="Statut">
          <Specimen name='status="online"'>
            <Avatar status="online">
              <AvatarFallback>MD</AvatarFallback>
            </Avatar>
          </Specimen>
          <Specimen name='status="busy"'>
            <Avatar status="busy">
              <AvatarFallback>PL</AvatarFallback>
            </Avatar>
          </Specimen>
          <Specimen name='status="away"'>
            <Avatar status="away">
              <AvatarFallback>EG</AvatarFallback>
            </Avatar>
          </Specimen>
          <Specimen name='status="offline"'>
            <Avatar status="offline">
              <AvatarFallback>HV</AvatarFallback>
            </Avatar>
          </Specimen>
        </SpecimenRow>
        <SpecimenRow title="Groupe">
          <Specimen name="AvatarGroup max={4} total={12}">
            <AvatarGroup max={4} total={12}>
              <Avatar>
                <AvatarFallback>AD</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarFallback>JM</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarFallback>LB</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarFallback>TN</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarFallback>SK</AvatarFallback>
              </Avatar>
            </AvatarGroup>
          </Specimen>
        </SpecimenRow>
      </div>
    </ShowcaseSection>
  )
}
