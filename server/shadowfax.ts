/**
 * Shadowfax (direct, no aggregator): the shipping rate at checkout, booking each paid order (one call
 * creates the shipment, assigns the AWB and queues the warehouse pickup), the label, and the tracking
 * webhook. API reference: https://developer.shadowfax.in/docs/api/forward-logistics
 *
 * Shadowfax is the site's only courier. Its rate is used only to check a pincode (delivery is free
 * for the customer: src/shared/pricing.ts). Without SHADOWFAX_TOKEN checkout skips the pincode check
 * and orders are fulfilled by hand from the admin.
 *
 * Configured by env:
 *   SHADOWFAX_TOKEN            API token (Shadowfax 360 → Resources → Authentication tokens)
 *   SHADOWFAX_ENV              "staging" (default: test server, nothing is picked up) or "production"
 *   SHADOWFAX_PICKUP_PINCODE   the warehouse the rider collects from
 *   SHADOWFAX_PICKUP_ADDRESS   its full address, one line
 *   SHADOWFAX_PICKUP_CITY
 *   SHADOWFAX_PICKUP_PHONE     10-digit number the rider calls at pickup
 *   SHADOWFAX_PICKUP_TYPE      seller (default) or warehouse. API orders need seller: with warehouse, Shadowfax
 *                              kept no pickup address and assigned no rider (tested 15 Dec 2026). The address must
 *                              also be saved in Shadowfax 360 → Manage Address.
 * Optional:
 *   SHADOWFAX_PICKUP_NAME      contact / business name at the warehouse (default "VedikCare")
 *   SHADOWFAX_SERVICE          "Regular" (default) or "Surface", as set on the Shadowfax account
 *   SHADOWFAX_BOX_KG           one packed box in kg (default 1.3)
 *   SHADOWFAX_BOX_CM           one packed box as "LxBxH" in cm (default 26x20x12)
 *   SHADOWFAX_WEBHOOK_TOKEN    the Authorization header value set on the webhook in Shadowfax 360
 *
 * In staging every paid order is booked (test orders included: it's a test server). In production
 * only real-payment orders are booked automatically; the admin can still book any order by hand.
 */
import { MAX_QTY, site } from '../src/content/site.js'
import { PINCODE_RE } from '../src/shared/checkout.js'
import type { Config } from './config.js'
import { shippable, SKU, type CourierEvent, type QuoteResult } from './courier.js'
import { applyCourierEvent } from './courier-events.js'
import { db, must } from './db.js'
import { adminShipFailed } from './emails.js'
import { log } from './http.js'
import { sendMail } from './mail.js'
import type { InvoiceRow, OrderRow } from './types.js'

export const COURIER_NAME = 'Shadowfax'
/** Quotes are reused for 30 minutes, so checkout and order creation see the same price. */
const QUOTE_TTL_MS = 30 * 60 * 1000
/** Orders paid longer ago than this are never booked automatically (the admin can still book them). */
const AUTO_BOOK_WINDOW_MS = 3 * 24 * 3600 * 1000
/** Couriers bill the larger of the actual and the volumetric weight (L×B×H cm / 5000). */
const VOLUMETRIC_DIVISOR = 5000

export type ShadowfaxConfig = {
  token: string
  env: 'staging' | 'production'
  service: 'Regular' | 'Surface'
  pickup: { name: string; phone: string; address: string; city: string; pincode: string }
  /** Shadowfax's pickup model; the address must also be saved in Shadowfax 360 → Manage Address. */
  pickupType: 'seller' | 'warehouse'
  boxKg: number
  box: { l: number; b: number; h: number }
}

const num = (raw: string | undefined, fallback: number) => {
  const n = Number(raw)
  return raw && Number.isFinite(n) && n > 0 ? n : fallback
}

/** null when Shadowfax isn't switched on (no SHADOWFAX_TOKEN); throws when it is but set up wrong. */
export function shadowfaxConfig(env: Record<string, string | undefined> = process.env): ShadowfaxConfig | null {
  const token = env.SHADOWFAX_TOKEN?.trim()
  if (!token) return null
  const pincode = env.SHADOWFAX_PICKUP_PINCODE?.trim() ?? ''
  const phone = (env.SHADOWFAX_PICKUP_PHONE ?? '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')
  const address = env.SHADOWFAX_PICKUP_ADDRESS?.trim() ?? ''
  const city = env.SHADOWFAX_PICKUP_CITY?.trim() ?? ''
  if (!PINCODE_RE.test(pincode)) throw new Error('SHADOWFAX_PICKUP_PINCODE must be a 6-digit pincode')
  if (!/^\d{10}$/.test(phone)) throw new Error('SHADOWFAX_PICKUP_PHONE must be a 10-digit mobile number')
  if (!address || !city) throw new Error('SHADOWFAX_PICKUP_ADDRESS and SHADOWFAX_PICKUP_CITY are required')
  const pickupType = env.SHADOWFAX_PICKUP_TYPE?.trim().toLowerCase() || 'seller'
  if (pickupType !== 'seller' && pickupType !== 'warehouse') throw new Error('SHADOWFAX_PICKUP_TYPE must be "seller" or "warehouse"')
  const mode = env.SHADOWFAX_ENV?.trim().toLowerCase()
  if (mode && mode !== 'staging' && mode !== 'production') throw new Error('SHADOWFAX_ENV must be "staging" or "production"')
  const [l, b, h] = (env.SHADOWFAX_BOX_CM ?? '').toLowerCase().split('x').map(Number)
  return {
    token,
    env: mode === 'production' ? 'production' : 'staging',
    service: env.SHADOWFAX_SERVICE?.trim().toLowerCase() === 'surface' ? 'Surface' : 'Regular',
    pickup: { name: env.SHADOWFAX_PICKUP_NAME?.trim() || site.brand.name, phone, address, city, pincode },
    pickupType,
    boxKg: num(env.SHADOWFAX_BOX_KG, 1.3),
    box: [l, b, h].every((n) => Number.isFinite(n) && n > 0) ? { l, b, h } : { l: 26, b: 20, h: 12 },
  }
}

const apiBase = (cfg: ShadowfaxConfig) =>
  (process.env.SHADOWFAX_API_URL?.trim() || (cfg.env === 'production' ? 'https://dale.shadowfax.in/api' : 'https://dale.staging.shadowfax.in/api')).replace(/\/$/, '')

/** Shadowfax's public tracking page for an AWB. */
export const shadowfaxTrackingUrl = (awb: string) => `https://tracker.shadowfax.in/#/awb/${encodeURIComponent(awb)}`

/** The AWB itself, also when given Shadowfax's tracker link (http(s)://tracker.shadowfax.in/#/awb/SF…). */
export const awbFrom = (raw: string) => {
  const t = raw.trim()
  return (/\/awb\/([A-Za-z0-9]+)/.exec(t)?.[1] ?? t).toUpperCase()
}

/** Weight Shadowfax bills for `qty` boxes, in kg (boxes stack: one footprint, qty boxes high). */
export function billedKg(cfg: Pick<ShadowfaxConfig, 'boxKg' | 'box'>, qty: number) {
  const actual = cfg.boxKg * qty
  const volumetric = (cfg.box.l * cfg.box.b * cfg.box.h * qty) / VOLUMETRIC_DIVISOR
  return { actual: round2(actual), volumetric: round2(volumetric), billed: round2(Math.max(actual, volumetric)) }
}
const round2 = (n: number) => Math.round(n * 100) / 100

type Opts = { cfg?: ShadowfaxConfig | null; fetchImpl?: typeof fetch; now?: () => number; timeoutMs?: number }

async function call(cfg: ShadowfaxConfig, path: string, init: { method?: 'GET' | 'POST'; body?: unknown }, opts: Omit<Opts, 'cfg'> = {}) {
  const res = await (opts.fetchImpl ?? fetch)(`${apiBase(cfg)}${path}`, {
    method: init.method ?? 'GET',
    headers: { authorization: `Token ${cfg.token}`, accept: 'application/json', ...(init.body ? { 'content-type': 'application/json' } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
  })
  return { res, body: (await res.json().catch(() => null)) as unknown }
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null)

/** Shadowfax's `errors` (a string, a list, or an object of field errors) as one short line. */
export function errorText(body: unknown) {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const flat = (v: unknown): string[] =>
    typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(flat) : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => flat(x).map((m) => `${k}: ${m}`)) : []
  return (flat(b.errors).join('; ') || str(b.message) || str(b.responseMsg) || 'no details').slice(0, 200)
}

// ── Rate at checkout ─────────────────────────────────────────────────────────

const quotes = new Map<string, { result: QuoteResult; until: number }>()
/** For tests. */
export function resetShadowfaxCache() {
  quotes.clear()
}

/**
 * The shipping quote for `qty` boxes to `pincode`: Shadowfax must deliver there on the account's
 * service tier, and the rate calculator gives the price (shipping + GST, rounded up to whole rupees).
 */
export async function quoteShadowfax(pincode: string, qty: number, opts: Opts = {}): Promise<QuoteResult> {
  const cfg = opts.cfg === undefined ? shadowfaxConfig() : opts.cfg
  if (!cfg) return { status: 'unavailable' }
  if (!PINCODE_RE.test(pincode) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return { status: 'not_serviceable' }
  const now = (opts.now ?? Date.now)()
  const key = `${pincode}:${qty}`
  const hit = quotes.get(key)
  if (hit && hit.until > now) return hit.result

  let result: QuoteResult
  try {
    const [svc, rate] = await Promise.all([
      call(cfg, `/v1/clients/serviceability/?${new URLSearchParams({ service: 'customer_delivery', pincodes: pincode })}`, {}, opts),
      call(cfg, '/v1/clients/rate_calculator/', { method: 'POST', body: { origin_pincode: Number(cfg.pickup.pincode), destination_pincode: Number(pincode), weight: billedKg(cfg, qty).billed, service: 'forward' } }, opts),
    ])
    const r = (rate.body ?? {}) as { message?: string; shipping_rate?: string | null; gst?: string | null }
    const total = Number(r.shipping_rate) + Number(r.gst ?? 0)
    if (!svc.res.ok || !Array.isArray(svc.body) || !rate.res.ok) {
      log('shadowfax_quote_bad_reply', { svc: svc.res.status, rate: rate.res.status, message: errorText(rate.body) })
      result = { status: 'unavailable' }
    } else {
      const tiers = (svc.body as { code?: number; services?: unknown[] }[]).find((p) => String(p.code) === pincode)?.services ?? []
      const delivers = tiers.some((t) => typeof t === 'string' && t.toLowerCase() === cfg.service.toLowerCase())
      if (!delivers || r.shipping_rate == null) result = { status: 'not_serviceable' }
      else if (!Number.isFinite(total) || total < 0) result = { status: 'unavailable' }
      else result = { status: 'ok', quote: { paise: Math.ceil(total) * 100, courierName: COURIER_NAME, etdDays: null, etdDate: null, cod: true } }
    }
  } catch (err) {
    log('shadowfax_quote_error', { message: err instanceof Error ? err.message.slice(0, 160) : 'unknown' })
    result = { status: 'unavailable' }
  }
  if (result.status !== 'unavailable') quotes.set(key, { result, until: now + QUOTE_TTL_MS })
  return result
}

// ── Booking ──────────────────────────────────────────────────────────────────

const rupees = (paise: number) => Math.round(paise) / 100

/** The "Place forward order" body for one of our orders (warehouse pickup, returns to the warehouse). */
export function shadowfaxOrderBody(o: OrderRow, cfg: ShadowfaxConfig, app: Pick<Config, 'gst'>, inv: Pick<InvoiceRow, 'invoice_no'> | null) {
  const w = billedKg(cfg, o.qty)
  const goods = o.total_paise - o.shipping_paise - o.cod_fee_paise
  const warehouse = { name: cfg.pickup.name, contact: cfg.pickup.phone, address_line_1: cfg.pickup.address, city: cfg.pickup.city, pincode: Number(cfg.pickup.pincode) }
  return {
    order_details: {
      client_order_id: o.order_no,
      product_value: rupees(goods),
      total_amount: rupees(o.total_paise),
      payment_mode: o.payment_method === 'cod' ? 'cod' : 'prepaid',
      // What the rider collects: the whole order total, for cash on delivery.
      cod_amount: o.payment_method === 'cod' ? rupees(o.total_paise) : 0,
      actual_weight: w.actual,
      volumetric_weight: w.volumetric,
      order_service: cfg.service,
    },
    customer_details: {
      name: o.name.slice(0, 100),
      contact: o.mobile,
      address_line_1: [o.line1, o.line2, o.landmark ? `Near ${o.landmark}` : ''].filter(Boolean).join(', '),
      city: o.city.slice(0, 50),
      state: o.state.slice(0, 40),
      pincode: Number(o.pincode),
    },
    // 'seller': Shadowfax keeps this pickup address and sends a rider (Pending Pickup). With 'warehouse' it
    // kept no pickup address and the order sat at "New" (VC-000018, VC-000020; seller confirmed 15 Dec 2026).
    pickup_details: { pickup_type: cfg.pickupType, ...warehouse },
    return_details: { return_type: cfg.pickupType === 'seller' ? 'seller' : 'origin', ...warehouse },
    product_details: [
      {
        sku_name: `${site.product.name} - Chocolate, box of 28 sachets`,
        sku_id: SKU,
        price: rupees(o.unit_price_paise),
        category: 'Health supplements',
        brand: site.brand.name,
        ...(app.gst.hsn ? { hsn_code: app.gst.hsn } : {}),
        ...(inv ? { invoice_no: inv.invoice_no.slice(0, 50) } : {}),
        additional_details: { quantity: o.qty },
      },
    ],
  }
}

/**
 * Create the shipment: Shadowfax assigns the AWB and queues the pickup in the same call.
 * A replayed order number (Shadowfax keeps them a few minutes) returns the AWB it already has.
 */
export async function placeShadowfaxOrder(o: OrderRow, cfg: ShadowfaxConfig, app: Pick<Config, 'gst'>, inv: Pick<InvoiceRow, 'invoice_no'> | null, fetchImpl?: typeof fetch) {
  const { res, body } = await call(cfg, '/v3/clients/orders/', { method: 'POST', body: shadowfaxOrderBody(o, cfg, app, inv) }, { fetchImpl, timeoutMs: 20_000 })
  const b = (body && typeof body === 'object' ? body : {}) as { message?: string; data?: { id?: number; awb_number?: string; promised_delivery_date?: string | null }; AWB?: string }
  if (b.message === 'Success' && str(b.data?.awb_number)) {
    const etd = Date.parse(b.data?.promised_delivery_date ?? '')
    return { awb: awbFrom(str(b.data!.awb_number)!), etd: Number.isNaN(etd) ? null : new Date(etd).toISOString(), shadowfaxId: str(b.data?.id) }
  }
  // "Failure" with COID + AWB: this order number is already booked (e.g. our earlier call timed out after
  // Shadowfax created it). Adopt that AWB; the event records it as a replay so the admin can check it.
  if (str(b.AWB)) return { awb: awbFrom(str(b.AWB)!), etd: null, shadowfaxId: null, replay: true as const }
  throw new Error(`Shadowfax did not book the shipment (${res.status}): ${errorText(body)}`)
}

/** The printable label (PDF link, valid 2 days). Only before the rider has picked the box up. */
export async function shadowfaxLabel(awb: string, opts: Opts = {}) {
  const cfg = opts.cfg === undefined ? shadowfaxConfig() : opts.cfg
  if (!cfg) throw new Error('Shadowfax is not connected')
  const { res, body } = await call(cfg, '/client/generate_label/', { method: 'POST', body: { awb_number: awb, file_type: 'pdf' } }, { fetchImpl: opts.fetchImpl, timeoutMs: 20_000 })
  const url = str((body as { data?: { label_url?: string } } | null)?.data?.label_url)
  if (!res.ok || !url) throw new Error(`Shadowfax could not make the label (${res.status}): ${errorText(body)}`)
  return url
}

/** The label file itself. Shadowfax's link downloads instead of opening, so the admin gets the PDF from us. */
export async function shadowfaxLabelPdf(awb: string, opts: Opts = {}) {
  const url = await shadowfaxLabel(awb, opts)
  const res = await (opts.fetchImpl ?? fetch)(url, { signal: AbortSignal.timeout(20_000) })
  const pdf = new Uint8Array(await res.arrayBuffer())
  // "%PDF" — anything else is an error page, not a label.
  if (!res.ok || String.fromCharCode(...pdf.subarray(0, 4)) !== '%PDF') throw new Error(`Shadowfax’s label file could not be opened (${res.status}). Please try again.`)
  return pdf
}

const event = async (orderId: string, type: string, source: 'system' | 'admin', detail: Record<string, unknown>, actor?: string) =>
  must(await db().from('order_events').insert({ order_id: orderId, type, source, actor: actor ?? null, detail }), 'insert event')

export type BookResult = 'booked' | 'off' | 'not_ready'

/**
 * Can the admin book this order? Paid, no AWB yet, and New or already marked Packed by hand (packing
 * the box before booking the courier is normal; a Packed order then just gets its AWB and pickup).
 */
export const bookable = (o: Pick<OrderRow, 'payment_status' | 'tracking_no' | 'fulfilment_status'>) =>
  shippable(o) && !o.tracking_no && (o.fulfilment_status === 'new' || o.fulfilment_status === 'packed')

/**
 * Book the order with Shadowfax and move it to Packed on the website (the customer gets the usual
 * email with the tracking link; an order already Packed keeps its status and just gets the AWB).
 * Throws with Shadowfax's reason.
 */
export async function bookShadowfax(
  o: OrderRow,
  inv: Pick<InvoiceRow, 'invoice_no'> | null,
  app: Config,
  source: 'system' | 'admin',
  actor?: string,
  opts: { cfg?: ShadowfaxConfig | null; fetchImpl?: typeof fetch } = {},
): Promise<BookResult> {
  const cfg = opts.cfg === undefined ? shadowfaxConfig() : opts.cfg
  if (!cfg) return 'off'
  if (!bookable(o)) return 'not_ready'
  const placed = await placeShadowfaxOrder(o, cfg, app, inv, opts.fetchImpl)
  const { awb, etd, shadowfaxId } = placed
  const url = shadowfaxTrackingUrl(awb)
  must(await db().from('orders').update({ tracking_no: awb, tracking_url: url, courier: COURIER_NAME }).eq('id', o.id).is('tracking_no', null), 'save awb')
  await event(o.id, 'shadowfax_booked', source, { awb, env: cfg.env, shadowfax_id: shadowfaxId, pickup_type: cfg.pickupType, ...('replay' in placed ? { replay: true } : {}) }, actor)
  log('shadowfax_booked', { order_no: o.order_no, awb, env: cfg.env })
  // Same path as a courier webhook: Packed, AWB + tracking link saved, customer emailed.
  await applyCourierEvent(
    { awb, courierName: COURIER_NAME, status: 'PICKUP SCHEDULED', statusAt: new Date().toISOString(), etd, channelOrderId: o.order_no, trackingUrl: url },
    app,
  )
  return 'booked'
}

/** Should the site book this order with Shadowfax now, without anyone asking? */
export function autoBookDue(
  o: Pick<OrderRow, 'payment_status' | 'tracking_no' | 'fulfilment_status' | 'is_test' | 'paid_at' | 'created_at'>,
  cfg: ShadowfaxConfig | null,
  now = Date.now(),
) {
  if (!cfg || !shippable(o) || o.tracking_no || o.fulfilment_status !== 'new') return false
  if (o.is_test && cfg.env === 'production') return false
  const since = o.payment_status === 'cod' ? o.created_at : o.paid_at
  return !!since && now - Date.parse(since) < AUTO_BOOK_WINDOW_MS
}

/**
 * The automatic step (after payment, and the daily retry): book if due; never throws. On failure the
 * admins are emailed (once a day at most per order) and the admin page shows the reason.
 */
export async function autoBookShadowfax(o: OrderRow, inv: Pick<InvoiceRow, 'invoice_no'> | null, app: Config): Promise<'booked' | 'skipped' | 'failed'> {
  const cfg = shadowfaxConfig()
  if (!autoBookDue(o, cfg)) return 'skipped'
  try {
    return (await bookShadowfax(o, inv, app, 'system', undefined, { cfg })) === 'booked' ? 'booked' : 'skipped'
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 300) : 'unknown error'
    log('shadowfax_book_failed', { order_no: o.order_no, message })
    await event(o.id, 'shadowfax_book_failed', 'system', { message }).catch(() => {})
    if (app.adminAlertEmails.length) {
      const day = new Date().toISOString().slice(0, 10)
      await sendMail({ to: app.adminAlertEmails, ...adminShipFailed(o, message, app), idempotencyKey: `order-${o.id}-ship-failed-${day}` }).catch((e) =>
        log('ship_failed_email_failed', { order_no: o.order_no, message: e instanceof Error ? e.message.slice(0, 160) : 'error' }),
      )
    }
    return 'failed'
  }
}

// ── Tracking (pulled from Shadowfax) ─────────────────────────────────────────

export type TrackEvent = { at: string | null; statusId: string | null; status: string | null; location: string | null; remarks: string | null }
/** One shipment as Shadowfax reports it now: its ids, status, rider and scan history (oldest first). */
export type Tracked = {
  shadowfaxId: string | null
  awb: string
  clientOrderId: string | null
  statusId: string | null
  status: string | null
  orderDate: string | null
  promisedDelivery: string | null
  riderName: string | null
  riderContact: string | null
  trackUrl: string
  history: TrackEvent[]
}

const iso = (v: unknown) => {
  const t = Date.parse(str(v) ?? '')
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}

/** Shadowfax's tracking reply (single or one bulk item) → Tracked. */
export function parseTracked(raw: unknown): Tracked | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  // Single track: { order_details, tracking_details }; bulk: the order fields flattened + tracking_details.
  const od = (r.order_details && typeof r.order_details === 'object' ? r.order_details : r) as Record<string, unknown>
  const awb = str(od.awb_number)
  if (!awb) return null
  const history = (Array.isArray(r.tracking_details) ? r.tracking_details : Array.isArray(od.tracking_details) ? od.tracking_details : [])
    .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object')
    .map((e) => ({ at: iso(e.created ?? e.event_timestamp), statusId: str(e.status_id ?? e.event), status: str(e.status), location: str(e.location), remarks: str(e.remarks) }))
  return {
    shadowfaxId: str(od.id),
    awb,
    clientOrderId: str(od.client_order_id),
    statusId: str(od.status),
    status: str(od.status_display),
    orderDate: str(od.order_date),
    promisedDelivery: str(od.promised_delivery_date),
    riderName: str(od.rider_name),
    riderContact: str(od.rider_contact),
    trackUrl: str(od.customer_track_url) ?? shadowfaxTrackingUrl(awb),
    history,
  }
}

/** Track one shipment. Throws with Shadowfax's reason (e.g. an AWB booked on the other server). */
export async function trackShadowfax(awb: string, opts: Opts = {}): Promise<Tracked> {
  const cfg = opts.cfg === undefined ? shadowfaxConfig() : opts.cfg
  if (!cfg) throw new Error('Shadowfax is not connected')
  awb = awbFrom(awb)
  const { res, body } = await call(cfg, `/v4/clients/orders/${encodeURIComponent(awb)}/track/`, {}, { fetchImpl: opts.fetchImpl, timeoutMs: 15_000 })
  const t = res.ok ? parseTracked(body) : null
  if (!t) throw new Error(`Shadowfax could not find ${awb} (${res.status}): ${errorText(body)}`)
  return t
}

/** Track up to 50 shipments in one call; AWBs Shadowfax doesn't know are left out. */
export async function bulkTrackShadowfax(awbs: string[], opts: Opts = {}): Promise<Tracked[]> {
  const cfg = opts.cfg === undefined ? shadowfaxConfig() : opts.cfg
  if (!cfg || !awbs.length) return []
  const { res, body } = await call(cfg, '/v4/clients/bulk_track/', { method: 'POST', body: { awb_numbers: awbs.slice(0, 50) } }, { fetchImpl: opts.fetchImpl, timeoutMs: 20_000 })
  const data = (body as { data?: unknown[] } | null)?.data
  if (!res.ok || !Array.isArray(data)) throw new Error(`Shadowfax bulk tracking failed (${res.status}): ${errorText(body)}`)
  return data.map(parseTracked).filter((t): t is Tracked => !!t)
}

/**
 * The latest status Shadowfax reports, as a courier event for our order flow (null: nothing to
 * record yet, e.g. just booked). The newest scan wins; without scans, the order's own status.
 */
export function latestEvent(t: Tracked): CourierEvent | null {
  const last = t.history.at(-1)
  const code = last?.statusId ?? t.statusId
  const status = code ? shadowfaxStatus(code, last?.status ?? t.status) : null
  if (!status) return null
  const etd = iso(t.promisedDelivery)
  return { awb: t.awb, courierName: COURIER_NAME, status, statusAt: last?.at ?? null, etd, channelOrderId: t.clientOrderId, trackingUrl: shadowfaxTrackingUrl(t.awb) }
}

/** Bring an order up to date from what Shadowfax reports (same path as the webhook). */
export async function syncTracked(t: Tracked, app: Config) {
  const ev = latestEvent(t)
  return ev ? applyCourierEvent(ev, app) : 'nothing'
}

/**
 * Pull the latest status of every open Shadowfax shipment (booked, not yet delivered) and apply it,
 * so the admin matches the Shadowfax dashboard even if a webhook call was missed. Up to 50 per run.
 */
export async function syncOpenShipments(app: Config, opts: Opts = {}) {
  const cfg = opts.cfg === undefined ? shadowfaxConfig() : opts.cfg
  if (!cfg) return { checked: 0, updated: 0, missing: 0 }
  const open = must(
    await db()
      .from('orders')
      .select('tracking_no')
      .eq('courier', COURIER_NAME)
      .not('tracking_no', 'is', null)
      .in('payment_status', ['paid', 'cod'])
      .in('fulfilment_status', ['new', 'packed', 'shipped'])
      .order('created_at', { ascending: false })
      .limit(50),
    'open shipments',
  ) as { tracking_no: string }[]
  const tracked = await bulkTrackShadowfax(open.map((o) => awbFrom(o.tracking_no)), { ...opts, cfg })
  let updated = 0
  for (const t of tracked) {
    const r = await syncTracked(t, app)
    if (r === 'advanced' || r === 'updated') updated++
  }
  log('shadowfax_sync', { checked: open.length, found: tracked.length, updated })
  return { checked: open.length, updated, missing: open.length - tracked.length }
}

// ── Tracking webhook ─────────────────────────────────────────────────────────

/**
 * Shadowfax's status code → the courier label our order flow understands (server/courier.ts
 * stageFor): Packed / Shipped / Delivered, or a problem (RTO, lost, failed delivery…) the admins hear about.
 * null: nothing to record (the order was only just created).
 */
export function shadowfaxStatus(code: string, display: string | null): string | null {
  switch (code.toLowerCase()) {
    case 'new':
      return null
    case 'assigned_for_pickup':
    case 'assigned_for_seller_pickup':
    case 'ofp':
      return 'OUT FOR PICKUP'
    case 'pickup_not_attempted':
    case 'seller_initiated_delay':
      return 'PICKUP RESCHEDULED'
    case 'seller_not_contactable':
    case 'pickup_on_hold':
    case 'qc_failed':
      return `PICKUP EXCEPTION - ${(display ?? code).toUpperCase()}`.slice(0, 80)
    case 'picked':
    case 'received_from_client_warehouse':
      return 'PICKED UP'
    case 'recd_at_rev_hub':
    case 'recd_at_fwd_hub':
    case 'recd_at_fwd_dc':
    case 'pincode_updated':
    case 'pending_inscan':
    case 'reopen_ndr':
      return 'IN TRANSIT'
    case 'assigned_for_delivery':
    case 'ofd':
      return 'OUT FOR DELIVERY'
    case 'delivered':
      return 'DELIVERED'
    case 'cid':
    case 'nc':
    case 'na':
    case 'on_hold':
    case 'ewb_on_hold':
    case 'partially_delivered':
      return `UNDELIVERED - ${(display ?? code).toUpperCase()}`.slice(0, 80)
    case 'cancelled_by_customer':
      return 'CANCELED'
    case 'rto':
    case 'rts':
    case 'rts_in_process':
      return 'RTO INITIATED'
    case 'rto_d':
    case 'rts_d':
      return 'RTO DELIVERED'
    case 'rto_nd':
    case 'rts_nd':
      return 'RTO UNDELIVERED'
    case 'lost':
      return 'LOST'
    default:
      return display ? display.toUpperCase().slice(0, 80) : null
  }
}

/** The webhook body → the event, or null if it carries nothing to record. */
export function parseShadowfaxEvent(body: unknown): CourierEvent | null {
  if (!body || typeof body !== 'object') return null
  const b = body as Record<string, unknown>
  const code = str(b.event) ?? str(b.status_id)
  if (!code) return null
  const status = shadowfaxStatus(code, str(b.status))
  if (!status) return null
  const awb = str(b.awb_number)
  const at = Date.parse(str(b.event_timestamp) ?? '')
  return {
    awb,
    courierName: COURIER_NAME,
    status,
    statusAt: Number.isNaN(at) ? null : new Date(at).toISOString(),
    etd: null,
    channelOrderId: str(b.order_id),
    trackingUrl: awb ? shadowfaxTrackingUrl(awb) : null,
  }
}
