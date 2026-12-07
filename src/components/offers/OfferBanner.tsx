import { useState } from 'react'
import { scrollToHash } from '../../animations'
import { site } from '../../content/site'
import { rememberCoupon, useOffers } from './useOffers'
import './offers.css'

const DISMISS_KEY = 'vc-banner-dismissed'

/** Thin announcement strip at the top of the homepage for the first offer marked "show in banner". */
export function OfferBanner() {
  const offers = useOffers()
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY)
    } catch {
      return null
    }
  })
  const offer = offers?.find((o) => o.showBanner)
  if (!offer || hidden === offer.id) return null
  const code = offer.coupon?.code

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, offer.id)
    } catch {
      /* fine */
    }
    setHidden(offer.id)
  }

  return (
    <div className="offer-card offer-banner !min-h-0 !rounded-none !p-0 !shadow-none hover:!transform-none" data-theme={offer.theme} role="region" aria-label="Offer">
      <div aria-hidden="true" className="offer-deco opacity-60" />
      <div className="relative mx-auto flex max-w-[1440px] items-center justify-center gap-3 px-12 py-2.5 text-center text-[13px] font-bold">
        <p className="m-0">
          {offer.badge && <span className="offer-badge mr-2 !px-2 !py-1 !text-[10.5px]">{offer.badge}</span>}
          {offer.title}
          {code && (
            <>
              {' '}
              · use code <strong className="tracking-[.1em]">{code}</strong>
            </>
          )}{' '}
          <button
            type="button"
            onClick={() => {
              if (code) rememberCoupon(code)
              scrollToHash(`#${site.shop.id}`)
            }}
            className="ml-1 cursor-pointer border-0 bg-transparent p-0 font-extrabold text-inherit underline underline-offset-[3px]"
          >
            {offer.ctaLabel || 'Shop now'} →
          </button>
        </p>
        <button type="button" onClick={dismiss} aria-label="Dismiss offer" className="absolute right-3 top-1/2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-inherit opacity-80 hover:opacity-100">
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  )
}
