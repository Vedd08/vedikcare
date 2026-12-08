import { site } from '../../content/site'
import { MobileNav } from '../layout/MobileNav'
import { ButtonLink } from '../ui/Button'
import { Logo } from '../ui/Logo'
import { SiteLink } from '../ui/SiteLink'
import { TruckIcon } from '../ui/TruckIcon'

/**
 * Static header at the top of the hero as approved (the compact sticky bar takes over once
 * the hero has scrolled away). Below 1024px the nav collapses into a full-screen menu.
 */
export function Header() {
  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-6 px-[6%] pt-4 md:pt-[22px]">
        <SiteLink href="#top" aria-label={`${site.brand.name} home`} className="flex items-center no-underline">
          <Logo markClass="h-10 md:h-[52px]" wordClass="h-[22px] md:h-7" />
        </SiteLink>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="m-0 flex list-none gap-10 p-0">
            {site.nav.map((l) => (
              <li key={l.href}>
                <SiteLink href={l.href} className="text-sm font-semibold text-body no-underline hover:text-cocoa-deep">
                  {l.label}
                </SiteLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <SiteLink href={site.trackOrder.href} className="hidden items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-body no-underline hover:text-cocoa-deep md:flex">
            <TruckIcon />
            {site.trackOrder.label}
          </SiteLink>
          <ButtonLink href={site.navCta.href} size="sm" className="max-sm:hidden">
            {site.navCta.label}
          </ButtonLink>
          <MobileNav className="lg:hidden" />
        </div>
      </div>
    </header>
  )
}
