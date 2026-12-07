import { useEffect, useState } from 'react'
import { COUPON_PREFILL_KEY, type PublicOffer } from '../../shared/promos'

/** One request per page load, shared by the banner and the offers section. */
let pending: Promise<PublicOffer[]> | null = null

function fetchOffers() {
  pending ??= fetch('/api/offers')
    .then((r) => (r.ok ? (r.json() as Promise<{ offers: PublicOffer[] }>) : { offers: [] }))
    .then((d) => d.offers ?? [])
    .catch(() => [])
  return pending
}

/** Live offers from the admin (empty until loaded, and when there are none). */
export function useOffers() {
  const [offers, setOffers] = useState<PublicOffer[] | null>(null)
  useEffect(() => {
    let alive = true
    fetchOffers().then((o) => alive && setOffers(o))
    return () => {
      alive = false
    }
  }, [])
  return offers
}

/** Checkout pre-fills this code (the customer still presses Apply). */
export function rememberCoupon(code: string) {
  try {
    sessionStorage.setItem(COUPON_PREFILL_KEY, code)
  } catch {
    /* private mode — the customer can type it */
  }
}

/** "Ends in 2 days" / "Ends in 5 h 12 min" / null when the end is far off or unset. */
export function endsIn(endsAt: string | null, now = Date.now()) {
  if (!endsAt) return null
  const ms = Date.parse(endsAt) - now
  if (ms <= 0) return 'Ended'
  const mins = Math.floor(ms / 60_000)
  const days = Math.floor(mins / 1440)
  if (days > 14) return null
  if (days >= 2) return `Ends in ${days} days`
  const h = Math.floor(mins / 60)
  if (h >= 1) return `Ends in ${h} h ${mins % 60} min`
  return `Ends in ${Math.max(1, mins)} min`
}
