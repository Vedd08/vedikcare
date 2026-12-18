import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { site } from '../../content/site'
import { META_PIXEL_ID } from '../../lib/features'
import { isTrackedPath, trackPage, useAdCookies } from '../../lib/metaPixel'
import { selectCount, useCart } from '../../store/cart'
import { Button } from '../ui/Button'

/** Sends the page events and asks about ad cookies. Renders nothing while no Pixel ID is set. */
export function MetaPixel() {
  return META_PIXEL_ID ? <Pixel /> : null
}

function Pixel() {
  const { pathname } = useLocation()
  const { choice, asking, choose } = useAdCookies()
  const last = useRef('')

  useEffect(() => {
    const now = `${pathname} ${choice}`
    if (last.current === now) return // React StrictMode runs effects twice in development
    last.current = now
    trackPage(pathname, selectCount(useCart.getState()))
  }, [pathname, choice])

  // First visit: ask on the shop pages, but never in the middle of checkout.
  const show = asking || (choice === null && isTrackedPath(pathname) && !pathname.startsWith('/checkout'))
  if (!show) return null

  return (
    <section
      aria-label="Ad cookies"
      className="fixed inset-x-3 bottom-3 z-50 rounded-[22px] border border-gold/35 bg-card p-5 text-ink shadow-[0_18px_48px_rgba(43,20,11,.28)] sm:left-5 sm:right-auto sm:bottom-5 sm:w-[400px]"
    >
      <p className="m-0 text-[14px] font-medium leading-[1.55] text-body">
        May we use Meta (Facebook and Instagram) cookies to see which ads work and show you our ads? The shop works the same either way.{' '}
        <Link to={site.policies.privacy} className="font-bold text-brown underline underline-offset-2">
          Privacy notice
        </Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Button size="sm" variant="secondary" onClick={() => choose('no')}>
          No thanks
        </Button>
        <Button size="sm" variant="secondary" onClick={() => choose('yes')}>
          Allow
        </Button>
      </div>
    </section>
  )
}
