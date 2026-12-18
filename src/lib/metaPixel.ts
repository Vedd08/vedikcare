/**
 * Meta Pixel (Facebook / Instagram ads). Off until VITE_META_PIXEL_ID is set, and even then nothing
 * is loaded or sent until the visitor taps "Allow" (src/components/layout/MetaPixel.tsx).
 *
 * Only the shop pages are tracked. /order/<token> must never reach Meta: whoever has that address
 * can open the customer's name, address and invoice. So Meta's own automatic tracking (page
 * changes, button clicks) is switched off and every event is sent from here.
 */
import { create } from 'zustand'
import { PRICE_PAISE, site } from '../content/site'
import { PRODUCT_SKU } from '../store/cart'
import { META_PIXEL_ID } from './features'

type Choice = 'yes' | 'no' | null
type Fbq = {
  (...args: unknown[]): void
  callMethod?: (...args: unknown[]) => void
  queue: unknown[][]
  push: unknown
  loaded: boolean
  version: string
  disablePushState: boolean
}
declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
  }
}

const SCRIPT = 'https://connect.facebook.net/en_US/fbevents.js'
const CHOICE_KEY = 'vc-ad-cookies'
const TRACKED = new Set(['/', '/shop', '/about', '/checkout'])

const cleanPath = (path: string) => path.replace(/(.)\/+$/, '$1')
export const isTrackedPath = (path: string) => TRACKED.has(cleanPath(path))

// ── The visitor's choice ──────────────────────────────────────────────────────

function savedChoice(): Choice {
  try {
    const v = localStorage.getItem(CHOICE_KEY)
    return v === 'yes' || v === 'no' ? v : null
  } catch {
    return null
  }
}

type AdCookies = { choice: Choice; asking: boolean; ask: () => void; choose: (choice: 'yes' | 'no') => void }

export const useAdCookies = create<AdCookies>()((set) => ({
  choice: savedChoice(),
  asking: false,
  /** "Ad cookies" in the footer: show the question again. */
  ask: () => set({ asking: true }),
  choose: (choice) => {
    try {
      localStorage.setItem(CHOICE_KEY, choice)
    } catch {
      /* storage blocked: the choice lasts until the page is closed */
    }
    set({ choice, asking: false })
    if (choice === 'yes') window.fbq?.('consent', 'grant')
    else {
      window.fbq?.('consent', 'revoke')
      const host = location.hostname.replace(/^www\./, '')
      for (const name of ['_fbp', '_fbc'])
        for (const domain of ['', `; domain=.${host}`]) document.cookie = `${name}=; path=/; max-age=0${domain}`
    }
  },
}))

// ── Loading and sending ───────────────────────────────────────────────────────

let ready = false
let loading: Promise<void> | null = null

function load(): Promise<void> {
  loading ??= new Promise<void>((resolve) => {
    const fbq = ((...args: unknown[]) => (fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args))) as unknown as Fbq
    Object.assign(fbq, { queue: [], push: fbq, loaded: true, version: '2.0', disablePushState: true })
    window.fbq = fbq
    window._fbq = fbq
    fbq('set', 'autoConfig', false, META_PIXEL_ID)
    fbq('init', META_PIXEL_ID)
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = () => {
      ready = true
      resolve()
    }
    // Blocked (ad blocker, offline): this visit isn't tracked, and the shop works the same.
    script.onerror = () => script.remove()
    document.head.appendChild(script)
  })
  return loading
}

function allowed(): boolean {
  if (!META_PIXEL_ID || useAdCookies.getState().choice !== 'yes' || !isTrackedPath(location.pathname)) return false
  // Reloaded straight from an order or admin page: the browser would pass that address on as the referrer.
  return !(document.referrer.startsWith(location.origin) && /^\/(order|admin)(\/|$)/.test(new URL(document.referrer).pathname))
}

/** Meta records the page address at the moment of sending, so the page is checked again once the script is in. */
function send(event: string, params?: Record<string, unknown>, eventID?: string) {
  if (!allowed()) return
  const fire = () => window.fbq?.('track', event, params ?? {}, eventID ? { eventID } : {})
  if (ready) fire()
  else void load().then(() => allowed() && fire())
}

// ── Events ────────────────────────────────────────────────────────────────────

const boxes = (qty: number, valuePaise = qty * PRICE_PAISE) => ({
  content_ids: [PRODUCT_SKU],
  content_type: 'product',
  content_name: site.product.fullName,
  contents: [{ id: PRODUCT_SKU, quantity: qty }],
  num_items: qty,
  value: valuePaise / 100,
  currency: 'INR',
})

/** PageView, plus ViewContent on /shop and InitiateCheckout on /checkout with something in the cart. */
export function trackPage(path: string, cartQty: number) {
  send('PageView')
  if (cleanPath(path) === '/shop') send('ViewContent', boxes(1))
  if (cleanPath(path) === '/checkout' && cartQty > 0) send('InitiateCheckout', boxes(cartQty))
}

export const trackAddToCart = (qty: number) => send('AddToCart', boxes(qty))

/** Call before leaving /checkout for the order page. The order number lets Meta drop a repeat. */
export const trackPurchase = (orderNo: string, qty: number, totalPaise: number) =>
  send('Purchase', { ...boxes(qty, totalPaise), order_id: orderNo }, `purchase-${orderNo}`)
