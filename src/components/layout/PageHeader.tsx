import { Link, NavLink } from 'react-router'
import { site } from '../../content/site'
import { Logo } from '../ui/Logo'
import { TruckIcon } from '../ui/TruckIcon'

const HelpIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.4-5.2A8.5 8.5 0 1 1 21 12z" />
    <path d="M9.6 9.6a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.4M12 16.6h.01" />
  </svg>
)

/** Pill link; the current page's pill is filled. */
const pill = ({ isActive }: { isActive: boolean }) =>
  `inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] max-[359px]:px-2.5 font-bold no-underline transition-colors sm:h-10 sm:px-4 sm:text-[13.5px] ${
    isActive ? 'border-brown bg-brown text-[#FFF3DA]' : 'border-brown/25 bg-[#FFFBF6] text-brown hover:border-brown hover:bg-brown hover:text-[#FFF3DA]'
  }`

/**
 * Simple header for the order, payment and policy pages (OrderConfirmed.dc.html).
 * Phones: smaller logo and two compact pills ("Track", "Help"); wider screens spell them out.
 */
export function PageHeader() {
  return (
    <header className="border-b border-gold/25">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-[5%] py-3 sm:py-4">
        <Link to="/" aria-label={`${site.brand.name} home`} className="flex min-w-0 shrink items-center no-underline">
          <Logo markClass="h-8 sm:h-10" wordClass="h-[18px] sm:h-[22px]" />
        </Link>
        <nav aria-label="Help" className="flex shrink-0 items-center gap-2">
          <NavLink to="/track" className={pill} aria-label="Track order">
            <TruckIcon />
            <span className="max-[359px]:sr-only sm:hidden">Track</span>
            <span className="hidden sm:inline">Track order</span>
          </NavLink>
          <NavLink to={site.policies.contact} className={pill} aria-label="Contact us">
            <HelpIcon />
            <span className="max-[359px]:sr-only sm:hidden">Help</span>
            <span className="hidden sm:inline">Contact us</span>
          </NavLink>
        </nav>
      </div>
    </header>
  )
}
