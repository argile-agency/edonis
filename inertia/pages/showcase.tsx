import { Head } from '@inertiajs/react'
import type { ComponentProps } from 'react'
import AppLayout from '~/components/layout/app-layout'
import { Hero } from '~/components/showcase/hero'
import { RichPageSection } from '~/components/showcase/rich-page-section'
import { AccessibilitySection } from '~/components/showcase/accessibility-section'
import { DashboardSection } from '~/components/showcase/dashboard-section'
import { ColoursSection } from '~/components/showcase/colours-section'
import { ButtonsSection } from '~/components/showcase/buttons-section'
import { FormsSection } from '~/components/showcase/forms-section'
import { BadgesSection } from '~/components/showcase/badges-section'
import { AlertsSection } from '~/components/showcase/alerts-section'
import { AvatarsSection } from '~/components/showcase/avatars-section'
import { CardsSection } from '~/components/showcase/cards-section'
import { SkeletonsSection } from '~/components/showcase/skeletons-section'

type LayoutProps = ComponentProps<typeof AppLayout>

interface Props {
  auth: { user: LayoutProps['user'] }
  appSettings: LayoutProps['appSettings']
  menus: LayoutProps['menus']
  samplePage: string
}

export default function Showcase({ auth, appSettings, menus, samplePage }: Props) {
  return (
    <>
      <Head title="Design system" />

      <AppLayout user={auth.user} appSettings={appSettings} menus={menus} width="wide">
        <div className="space-y-16">
          <Hero />
          <RichPageSection samplePage={samplePage} />
          <AccessibilitySection />
          <DashboardSection />
          <ColoursSection />
          <ButtonsSection />
          <FormsSection />
          <BadgesSection />
          <AlertsSection />
          <AvatarsSection />
          <CardsSection />
          <SkeletonsSection />
        </div>
      </AppLayout>
    </>
  )
}
