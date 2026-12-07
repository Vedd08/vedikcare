import { Link } from 'react-router'
import { site } from '../../content/site'
import { Logo } from '../ui/Logo'

/** Simple header for the order, payment and policy pages (OrderConfirmed.dc.html). */
export function PageHeader() {
  return (
    <header className="border-b border-gold/25">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-[5%] py-[18px]">
        <Link to="/" aria-label={`${site.brand.name} home`} className="flex items-center no-underline">
          <Logo markClass="h-10" wordClass="h-[22px]" />
        </Link>
        <span className="text-[13px] font-semibold text-muted">
          <Link to="/track" className="mr-3 text-brown underline hover:text-cocoa-deep">
            Track order
          </Link>
          Need help?{' '}
          <Link to={site.policies.contact} className="text-brown underline hover:text-cocoa-deep">
            Contact us
          </Link>
        </span>
      </div>
    </header>
  )
}
