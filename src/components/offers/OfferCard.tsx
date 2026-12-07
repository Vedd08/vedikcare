import { useEffect, useState } from 'react'
import type { PublicOffer } from '../../shared/promos'
import { endsIn, rememberCoupon } from './useOffers'
import './offers.css'

type Props = {
  offer: PublicOffer
  /** "Shop now" — scrolls to the shop (homepage) */
  onShop?: () => void
  /** Admin preview: no copying, no countdown ticking */
  preview?: boolean
}

/** A themed offer card (cocoa, gold, Diwali, Holi, Rakhi, Navratri, Christmas, New Year). */
export function OfferCard({ offer, onShop, preview = false }: Props) {
  const [copied, setCopied] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (preview || !offer.endsAt) return
    const t = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [preview, offer.endsAt])

  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 2200)
    return () => clearTimeout(t)
  }, [copied])

  const code = offer.coupon?.code
  const copy = async () => {
    if (!code || preview) return
    rememberCoupon(code)
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      /* still remembered for checkout */
    }
    setCopied(true)
  }
  const shop = () => {
    if (code) rememberCoupon(code)
    onShop?.()
  }
  const countdown = endsIn(offer.endsAt, now)
  const eyebrow = offer.kind === 'festive' && offer.festival ? `${offer.festival} special` : 'Limited-time offer'

  return (
    <article className="offer-card" data-theme={offer.theme} aria-label={`${offer.title}${code ? `, code ${code}` : ''}`}>
      <div aria-hidden="true" className="offer-deco" />
      <div className="relative flex h-full flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {offer.badge && <span className="offer-badge">{offer.badge}</span>}
          <span className="offer-eyebrow">{eyebrow}</span>
        </div>
        <h3 className="offer-title">{offer.title}</h3>
        {offer.subtitle && <p className="offer-sub">{offer.subtitle}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-2">
          {code && (
            <button type="button" className="offer-code" onClick={copy} aria-label={copied ? `Code ${code} copied` : `Copy code ${code}`}>
              <span className="offer-code-text">{code}</span>
              <span className="offer-code-act" aria-hidden="true">
                {copied ? 'Copied ✓' : 'Copy'}
              </span>
            </button>
          )}
          <button type="button" className="offer-cta" onClick={shop}>
            {offer.ctaLabel || 'Shop now'} <span aria-hidden="true">→</span>
          </button>
        </div>
        {(offer.coupon?.summary || countdown) && (
          <p className="offer-meta">
            {offer.coupon?.summary}
            {offer.coupon?.summary && countdown ? ' · ' : ''}
            {countdown && <span className="font-extrabold">{countdown}</span>}
          </p>
        )}
        <span role="status" className="sr-only">
          {copied ? `Code ${code} copied. It will be filled in at checkout.` : ''}
        </span>
      </div>
    </article>
  )
}
