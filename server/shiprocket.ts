/**
 * Shiprocket: the live courier rate and delivery estimate for a delivery pincode.
 * API reference: https://apidocs.shiprocket.in/ (Authentication API → Generate Token,
 * Couriers → Check Courier Serviceability).
 *
 * Configured by env (all three required to switch live shipping on):
 *   SHIPROCKET_EMAIL / SHIPROCKET_PASSWORD  the API user (Shiprocket → Settings → API), not the main login
 *   SHIPROCKET_PICKUP_PINCODE               where Shiprocket picks the parcels up
 * Optional:
 *   SHIPROCKET_BOX_KG    weight of one packed box in kg (default 1.3 — TODO: confirm with the client)
 *   SHIPROCKET_BOX_CM    one packed box as "LxBxH" in cm (default 26x20x12 — TODO: confirm)
 *   SHIPROCKET_COURIER   "recommended" (default: Shiprocket's recommended courier) or "cheapest"
 *   SHIPROCKET_PREFER_COURIER  part of a courier's name, e.g. "shadowfax": use that courier (its
 *                               cheapest service) wherever it serves the pincode, else SHIPROCKET_COURIER
 *   SHIPROCKET_PICKUP_LOCATION  the pickup address's name in Shiprocket (default "Primary")
 *   SHIPROCKET_SEND_ORDERS      which paid orders are created in Shiprocket: "live" (default: real
 *                               payments only), "all" (test-mode orders too) or "off"
 *   SHIPROCKET_WEBHOOK_TOKEN    the security token set on the tracking webhook (Settings → API → Webhooks)
 *   SHIPROCKET_AUTO_SHIP        "true": after creating the order, also assign the courier (AWB) and
 *                               schedule the pickup — Shiprocket's "Ship Now", charged to its wallet
 *
 * The customer pays the chosen courier's `rate`, rounded up to whole rupees.
 */
import { MAX_QTY, PRICE_PAISE } from '../src/content/site.js'
import { PINCODE_RE } from '../src/shared/checkout.js'
import { log } from './http.js'

/** SHIPROCKET_API_URL is only for local testing against a stand-in server. */
const api = () => (process.env.SHIPROCKET_API_URL?.trim() || 'https://apiv2.shiprocket.in/v1/external').replace(/\/$/, '')
/** Tokens last 10 days; log in again after 9. */
const TOKEN_TTL_MS = 9 * 24 * 3600 * 1000
/** Quotes are reused for 30 minutes, so checkout and order creation see the same price. */
const QUOTE_TTL_MS = 30 * 60 * 1000

export type ShiprocketConfig = {
  email: string
  password: string
  pickupPincode: string
  boxKg: number
  box: { l: number; b: number; h: number }
  pick: 'recommended' | 'cheapest'
  /** Lower-case part of a courier name to use whenever it serves the pincode (e.g. "shadowfax"). */
  prefer?: string | null
  /** Name of the pickup address in Shiprocket (orders are created against it). */
  pickupLocation: string
  sendOrders: 'live' | 'all' | 'off'
  /** Book the courier and the pickup automatically (server/shiprocket-ship.ts). */
  autoShip: boolean
}

export type Quote = {
  /** What the customer pays for shipping (whole rupees, in paise). */
  paise: number
  courierId: number
  courierName: string
  /** Estimated days in transit, when Shiprocket gives it. */
  etdDays: number | null
  /** Estimated delivery date, YYYY-MM-DD, when Shiprocket gives it. */
  etdDate: string | null
  /** Some courier to this pincode collects cash on delivery. */
  cod: boolean
}
export type QuoteResult = { status: 'ok'; quote: Quote } | { status: 'not_serviceable' } | { status: 'unavailable' }

const num = (raw: string | undefined, fallback: number) => {
  const n = Number(raw)
  return raw && Number.isFinite(n) && n > 0 ? n : fallback
}

/** null when live shipping isn't configured (the site then uses SHIPPING_PAISE). */
export function shiprocketConfig(env: Record<string, string | undefined> = process.env): ShiprocketConfig | null {
  const email = env.SHIPROCKET_EMAIL?.trim()
  const password = env.SHIPROCKET_PASSWORD?.trim()
  const pickupPincode = env.SHIPROCKET_PICKUP_PINCODE?.trim()
  if (!email || !password || !pickupPincode) return null
  if (!PINCODE_RE.test(pickupPincode)) throw new Error('SHIPROCKET_PICKUP_PINCODE must be a 6-digit pincode')
  const [l, b, h] = (env.SHIPROCKET_BOX_CM ?? '').toLowerCase().split('x').map(Number)
  const send = env.SHIPROCKET_SEND_ORDERS?.trim().toLowerCase()
  const dims = [l, b, h].every((n) => Number.isFinite(n) && n > 0) ? { l, b, h } : { l: 26, b: 20, h: 12 }
  return {
    email,
    password,
    pickupPincode,
    boxKg: num(env.SHIPROCKET_BOX_KG, 1.3),
    box: dims,
    pick: env.SHIPROCKET_COURIER?.trim() === 'cheapest' ? 'cheapest' : 'recommended',
    prefer: env.SHIPROCKET_PREFER_COURIER?.trim().toLowerCase() || null,
    pickupLocation: env.SHIPROCKET_PICKUP_LOCATION?.trim() || 'Primary',
    sendOrders: send === 'all' || send === 'off' ? send : 'live',
    autoShip: env.SHIPROCKET_AUTO_SHIP?.trim().toLowerCase() === 'true',
  }
}

type Courier = {
  courier_company_id?: number
  /** 1 = this courier collects cash on delivery */
  cod?: number
  courier_name?: string
  rate?: number | string
  estimated_delivery_days?: number | string
  etd?: string
}
type ServiceabilityReply = {
  status?: number
  message?: string
  data?: {
    available_courier_companies?: Courier[]
    recommended_courier_company_id?: number | null
    shiprocket_recommended_courier_id?: number | null
  }
}

/** "Jul 01, 2024" → "2024-07-01" (null if Shiprocket sends something else). */
export function etdToIso(etd: string | undefined): string | null {
  if (!etd) return null
  const t = Date.parse(etd)
  if (Number.isNaN(t)) return null
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * The courier to charge for: the preferred courier's cheapest service when it serves the pincode,
 * else Shiprocket's recommendation (or the cheapest, by config / as a fallback).
 */
export function pickCourier(reply: ServiceabilityReply, pick: ShiprocketConfig['pick'], prefer?: string | null): Quote | null {
  const list = (reply.data?.available_courier_companies ?? [])
    .map((c) => ({ c, rate: Number(c.rate) }))
    .filter(({ c, rate }) => Number.isFinite(rate) && rate >= 0 && typeof c.courier_company_id === 'number')
  if (!list.length) return null
  const recId = reply.data?.recommended_courier_company_id ?? reply.data?.shiprocket_recommended_courier_id ?? null
  const cheapest = list.reduce((a, b) => (b.rate < a.rate ? b : a))
  const preferred = prefer ? list.filter(({ c }) => (c.courier_name ?? '').toLowerCase().includes(prefer)) : []
  const chosen =
    (preferred.length && preferred.reduce((a, b) => (b.rate < a.rate ? b : a))) ||
    (pick === 'recommended' && list.find(({ c }) => c.courier_company_id === recId)) ||
    cheapest
  const days = Number.parseInt(String(chosen.c.estimated_delivery_days ?? ''), 10)
  return {
    paise: Math.ceil(chosen.rate) * 100,
    courierId: chosen.c.courier_company_id!,
    courierName: chosen.c.courier_name ?? '',
    etdDays: Number.isFinite(days) && days > 0 ? days : null,
    etdDate: etdToIso(chosen.c.etd),
    // Missing flag → assume COD is possible (Shiprocket's reply normally carries it).
    cod: list.some(({ c }) => c.cod !== 0),
  }
}

let token: { value: string; until: number } | null = null
const quotes = new Map<string, { result: QuoteResult; until: number }>()

/** For tests. */
export function resetShiprocketCache() {
  token = null
  quotes.clear()
}

type Opts = { cfg?: ShiprocketConfig | null; fetchImpl?: typeof fetch; now?: () => number; timeoutMs?: number }

async function login(cfg: ShiprocketConfig, fetchImpl: typeof fetch, now: number, timeoutMs: number) {
  const res = await fetchImpl(`${api()}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ email: cfg.email, password: cfg.password }),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const body = (await res.json().catch(() => ({}))) as { token?: string; message?: string }
  if (!res.ok || !body.token) throw new Error(`Shiprocket login failed (${res.status}${body.message ? `: ${body.message.slice(0, 80)}` : ''})`)
  token = { value: body.token, until: now + TOKEN_TTL_MS }
  return body.token
}

/**
 * An authenticated Shiprocket API call: uses the cached token (logging in when there is none),
 * and logs in once more if Shiprocket answers 401 (token revoked or expired early).
 */
export async function shiprocketFetch(path: string, init: { method?: string; body?: string }, cfg: ShiprocketConfig, opts: Omit<Opts, 'cfg'> = {}) {
  const fetchImpl = opts.fetchImpl ?? fetch
  const now = (opts.now ?? Date.now)()
  const timeoutMs = opts.timeoutMs ?? 8000
  const send = (bearer: string) =>
    fetchImpl(`${api()}${path}`, {
      method: init.method ?? 'GET',
      headers: { authorization: `Bearer ${bearer}`, accept: 'application/json', ...(init.body ? { 'content-type': 'application/json' } : {}) },
      body: init.body,
      signal: AbortSignal.timeout(timeoutMs),
    })
  const res = await send(token && token.until > now ? token.value : await login(cfg, fetchImpl, now, timeoutMs))
  return res.status === 401 ? send(await login(cfg, fetchImpl, now, timeoutMs)) : res
}

/**
 * The shipping quote for `qty` boxes to `pincode`.
 *   ok              → price + estimate
 *   not_serviceable → no courier delivers there
 *   unavailable     → Shiprocket didn't answer usefully (not cached, so the next try asks again)
 */
export async function quoteShipping(pincode: string, qty: number, opts: Opts = {}): Promise<QuoteResult> {
  const cfg = opts.cfg === undefined ? shiprocketConfig() : opts.cfg
  if (!cfg) return { status: 'unavailable' }
  if (!PINCODE_RE.test(pincode) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return { status: 'not_serviceable' }
  const fetchImpl = opts.fetchImpl ?? fetch
  const now = (opts.now ?? Date.now)()
  const timeoutMs = opts.timeoutMs ?? 8000

  const key = `${pincode}:${qty}`
  const hit = quotes.get(key)
  if (hit && hit.until > now) return hit.result

  const params = new URLSearchParams({
    pickup_postcode: cfg.pickupPincode,
    delivery_postcode: pincode,
    cod: '0',
    weight: String(Math.round(cfg.boxKg * qty * 100) / 100),
    length: String(cfg.box.l),
    breadth: String(cfg.box.b),
    // Boxes stack: one box's footprint, qty boxes high.
    height: String(cfg.box.h * qty),
    declared_value: String(Math.round((PRICE_PAISE * qty) / 100)),
  })

  let result: QuoteResult
  try {
    const res = await shiprocketFetch(`/courier/serviceability/?${params}`, {}, cfg, { fetchImpl, now: () => now, timeoutMs })
    const body = (await res.json().catch(() => null)) as ServiceabilityReply | null
    const quote = body ? pickCourier(body, cfg.pick, cfg.prefer) : null
    // "No courier" only when Shiprocket says so: an empty courier list, or a 404 status (in the
    // HTTP status or the body). Anything else odd is "unavailable", never a false "can't deliver".
    const emptyList = res.ok && Array.isArray(body?.data?.available_courier_companies)
    if (quote) result = { status: 'ok', quote }
    else if (body && (emptyList || res.status === 404 || body.status === 404)) result = { status: 'not_serviceable' }
    else {
      log('shiprocket_quote_bad_reply', { status: res.status, message: body?.message?.slice(0, 120) })
      result = { status: 'unavailable' }
    }
  } catch (err) {
    log('shiprocket_quote_error', { message: err instanceof Error ? err.message.slice(0, 160) : 'unknown' })
    result = { status: 'unavailable' }
  }

  if (result.status !== 'unavailable') quotes.set(key, { result, until: now + QUOTE_TTL_MS })
  return result
}
