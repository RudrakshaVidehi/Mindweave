import { CompareSection } from '@/components/compare-section'
import { ControlSection } from '@/components/control-section'
import { CtaFooter } from '@/components/cta-footer'
import { DaySection } from '@/components/day-section'
import { FaqSection } from '@/components/faq-section'
import { Hero } from '@/components/hero'
import { HireSection } from '@/components/hire-section'
import { RoleMarquee } from '@/components/role-marquee'
import { RolesSection } from '@/components/roles-section'
import { SiteHeader } from '@/components/site-header'
import { TeamSection } from '@/components/team-section'
import { ToolsSection } from '@/components/tools-section'

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <RoleMarquee />
        <HireSection />
        <DaySection />
        <TeamSection />
        <ToolsSection />
        <ControlSection />
        <RolesSection />
        <CompareSection />
        <FaqSection />
      </main>
      <CtaFooter />
    </>
  )
}
