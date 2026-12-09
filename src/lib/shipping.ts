import { useEffect, useState } from 'react'
import { formatPaise } from '../content/site'
import { parseShipping, type Shipping } from '../shared/pricing'

/** Live Shiprocket rates per pincode (see server/shiprocket.ts). */
export const LIVE_SHIPPING: boolean = __LIVE_SHIPPING__

/** Shipping as configured for this build: live, or the fixed SHIPPING_PAISE. */
export const SHIPPING: Shipping = LIVE_SHIPPING ? { status: 'live' } : parseShipping(__SHIPPING_PAISE__)

export type QuoteState =
  | { status: 'idle' }
  | { status: 'loading' }
  /** cod: some courier to this pincode collects cash on delivery */
  | { status: 'ok'; paise: number; etdDays: number | null; etdDate: string | null; cod: boolean }
  | { status: 'not_serviceable' }
  | { status: 'unavailable' }

const PIN_RE = /^[1-9]\d{5}$/

/** sessionStorage key: a pincode checked on the Shop section pre-fills the checkout. */
export const PINCODE_KEY = 'vc-pincode'

/**
 * The live shipping quote for `qty` boxes to `pincode` (idle while live shipping is off or the
 * pincode isn't 6 digits). Bump `refresh` to ask again. State is keyed by the request, so a
 * changed pincode reads "loading" straight away and a late answer for an old one is ignored.
 */
export function useShippingQuote(pincode: string, qty: number, refresh = 0): QuoteState {
  const key = `${pincode}:${qty}:${refresh}`
  const active = LIVE_SHIPPING && PIN_RE.test(pincode) && qty > 0
  const [answer, setAnswer] = useState<{ key: string; state: QuoteState } | null>(null)

  useEffect(() => {
    if (!active) return
    const ctrl = new AbortController()
    let cancelled = false
    const done = (state: QuoteState) => !cancelled && setAnswer({ key, state })
    let giveUp = 0
    const timer = window.setTimeout(() => {
      giveUp = window.setTimeout(() => ctrl.abort(), 15000)
      fetch(`/api/shipping/quote?pincode=${pincode}&qty=${qty}`, { signal: ctrl.signal })
        .then((r) => r.json() as Promise<{ status?: string; paise?: number; etdDays?: number | null; etdDate?: string | null; cod?: boolean }>)
        .then((r) => {
          if (r.status === 'ok' && typeof r.paise === 'number') done({ status: 'ok', paise: r.paise, etdDays: r.etdDays ?? null, etdDate: r.etdDate ?? null, cod: r.cod !== false })
          else done({ status: r.status === 'not_serviceable' ? 'not_serviceable' : 'unavailable' })
        })
        // Network error, bad JSON or the 15 s limit → "unavailable" (a cleanup abort is ignored).
        .catch(() => done({ status: 'unavailable' }))
        .finally(() => clearTimeout(giveUp))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
      clearTimeout(giveUp)
      ctrl.abort()
    }
  }, [active, key, pincode, qty])

  if (!active) return { status: 'idle' }
  return answer?.key === key ? answer.state : { status: 'loading' }
}

/** "Arrives by Fri, 12 Dec" / "Arrives in about 4 days" / null. */
export function etaText(q: QuoteState): string | null {
  if (q.status !== 'ok') return null
  if (q.etdDate) {
    const [y, m, d] = q.etdDate.split('-').map(Number)
    const date = new Date(y, m - 1, d)
    if (!Number.isNaN(date.getTime())) return `Arrives by ${date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`
  }
  return q.etdDays ? `Arrives in about ${q.etdDays} ${q.etdDays === 1 ? 'day' : 'days'}` : null
}

/** The summary line's value for live shipping. */
export function quoteLabel(q: QuoteState): string {
  switch (q.status) {
    case 'ok':
      return q.paise === 0 ? 'Free' : formatPaise(q.paise)
    case 'loading':
      return 'Calculating…'
    case 'not_serviceable':
      return 'Not available'
    case 'unavailable':
      return 'Couldn’t calculate'
    default:
      return 'Enter your pincode'
  }
}
