import { Link } from 'react-router'
import { site } from '../../content/site'
import { Logo } from '../ui/Logo'

/** Simple header for the order, payment and policy pages (OrderConfirmed.dc.html). */
export function PageHeader() {
  return (
    <header className="border-b border-gold/25">
      {/* Phones: smaller logo and just the two links, so the row never runs off the screen. */}
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-[5%] py-[14px] sm:gap-4 sm:py-[18px]">
        <Link to="/" aria-label={`${site.brand.name} home`} className="flex shrink-0 items-center no-underline">
          <Logo markClass="h-8 sm:h-10" wordClass="h-[18px] sm:h-[22px]" />
        </Link>
        <span className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-right text-[13px] font-semibold text-muted">
          <Link to="/track" className="whitespace-nowrap text-brown underline hover:text-cocoa-deep">
            Track order
          </Link>
          <span className="whitespace-nowrap">
            <span className="hidden sm:inline">Need help? </span>
            <Link to={site.policies.contact} className="text-brown underline hover:text-cocoa-deep">
              <span className="sm:hidden">Help</span>
              <span className="hidden sm:inline">Contact us</span>
            </Link>
          </span>
        </span>
      </div>
    </header>
  )
}
