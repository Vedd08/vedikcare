/**
 * Shiprocket shipments: create each paid order in Shiprocket, and read Shiprocket's tracking webhook.
 * API reference: https://apidocs.shiprocket.in/ (Create Or Update Order → Create Custom Order; Webhooks).
 *
 * After an order is created here it appears in the Shiprocket panel under Orders → New, where the
 * client assigns the courier, prints the label and schedules the pickup as usual. From then on
 * Shiprocket's webhook (routes/courier/webhook.ts) moves the order along on the website.
 */
import { site } from '../src/content/site.js'
import type { Config } from './config.js'
import { db, must } from './db.js'
import { log } from './http.js'
import { shiprocketConfig, shiprocketFetch, type ShiprocketConfig } from './shiprocket.js'
import type { FulfilmentStatus, InvoiceRow, OrderRow } from './types.js'

export const SKU = 'VC-CHOC-28'
/** Orders paid longer ago than this are never sent automatically (the admin can still send them). */
const AUTO_SEND_WINDOW_MS = 3 * 24 * 3600 * 1000

/** Shiprocket's public tracking page for an AWB. */
export const trackingUrlFor = (awb: string) => `https://shiprocket.co/tracking/${encodeURIComponent(awb)}`

/** Paid online, or confirmed for cash on delivery: ready to ship. */
export const shippable = (o: Pick<OrderRow, 'payment_status'>) => o.payment_status === 'paid' || o.payment_status === 'cod'

/** Should this order be created in Shiprocket now, without anyone asking? */
export function autoSendDue(o: Pick<OrderRow, 'payment_status' | 'shiprocket_at' | 'is_test' | 'paid_at' | 'created_at'>, cfg: ShiprocketConfig | null, now = Date.now()) {
  if (!cfg || cfg.sendOrders === 'off' || !shippable(o) || o.shiprocket_at) return false
  if (o.is_test && cfg.sendOrders !== 'all') return false
  // COD orders have no paid_at until delivery: they count from when they were placed.
  const since = o.payment_status === 'cod' ? o.created_at : o.paid_at
  return !!since && now - Date.parse(since) < AUTO_SEND_WINDOW_MS
}

const rupees = (paise: number) => Math.round(paise) / 100

/** "2026-12-09 14:05" in IST, the format Shiprocket's order_date takes. */
export function istDateTime(iso: string) {
  const d = new Date(Date.parse(iso) + 330 * 60_000)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
}

/**
 * The "Create Custom Order" body for one of our orders. Shiprocket's order total (what the courier
 * collects on a COD order) = sub_total (the items) + shipping_charges + transaction_charges
 * − total_discount, which here equals our total_paise. The COD charge goes in transaction_charges.
 */
export function shiprocketOrderBody(o: OrderRow, cfg: ShiprocketConfig, app: Pick<Config, 'gst'>, inv: Pick<InvoiceRow, 'invoice_no'> | null) {
  const [first, ...rest] = o.name.trim().split(/\s+/)
  const hsn = Number(app.gst.hsn)
  return {
    order_id: o.order_no,
    order_date: istDateTime(o.paid_at ?? o.created_at),
    pickup_location: cfg.pickupLocation,
    billing_customer_name: first,
    billing_last_name: rest.join(' '),
    billing_address: o.line1,
    billing_address_2: [o.line2, o.landmark ? `Near ${o.landmark}` : ''].filter(Boolean).join(', '),
    billing_city: o.city.slice(0, 30),
    billing_pincode: Number(o.pincode),
    billing_state: o.state,
    billing_country: 'India',
    billing_email: o.email,
    billing_phone: Number(o.mobile),
    shipping_is_billing: true,
    order_items: [
      {
        name: `${site.product.name} - Chocolate, box of 28 sachets`,
        sku: SKU,
        units: o.qty,
        selling_price: rupees(o.unit_price_paise),
        ...(app.gst.rateBp !== null ? { tax: app.gst.rateBp / 100 } : {}),
        ...(Number.isInteger(hsn) && hsn > 0 ? { hsn } : {}),
      },
    ],
    payment_method: o.payment_method === 'cod' ? 'COD' : 'Prepaid',
    shipping_charges: rupees(o.shipping_paise),
    ...(o.cod_fee_paise > 0 ? { transaction_charges: rupees(o.cod_fee_paise) } : {}),
    ...(o.coupon_discount_paise > 0 ? { total_discount: rupees(o.coupon_discount_paise) } : {}),
    sub_total: rupees(o.subtotal_paise),
    length: cfg.box.l,
    breadth: cfg.box.b,
    // Boxes stack: one box's footprint, qty boxes high (as in the rate quote).
    height: cfg.box.h * o.qty,
    weight: Math.round(cfg.boxKg * o.qty * 100) / 100,
    ...(o.gstin ? { customer_gstin: o.gstin } : {}),
    ...(inv ? { invoice_number: inv.invoice_no } : {}),
  }
}

type CreateReply = {
  order_id?: number
  shipment_id?: number
  status?: string
  awb_code?: string | null
  courier_name?: string | null
  message?: string
  errors?: Record<string, string[] | string>
  status_code?: number
}

/** Shiprocket's error reply as one short line (field errors first). */
function replyError(status: number, body: CreateReply | null) {
  const fields = body?.errors ? Object.values(body.errors).flat().join(' ') : ''
  return `Shiprocket order create failed (${status}): ${(fields || body?.message || 'no details').slice(0, 200)}`
}

export type SendResult = 'sent' | 'already_sent' | 'off' | 'not_paid'

/**
 * Create the order in Shiprocket and remember its ids. Throws with Shiprocket's reason when it
 * refuses (shown to the admin; the post-payment retry tries again).
 */
export async function sendOrderToShiprocket(
  o: OrderRow,
  inv: Pick<InvoiceRow, 'invoice_no'> | null,
  app: Pick<Config, 'gst'>,
  source: 'system' | 'admin',
  actor?: string,
  opts: { cfg?: ShiprocketConfig | null; fetchImpl?: typeof fetch } = {},
): Promise<SendResult> {
  const cfg = opts.cfg === undefined ? shiprocketConfig() : opts.cfg
  if (!cfg) return 'off'
  if (o.shiprocket_at) return 'already_sent'
  if (!shippable(o)) return 'not_paid'

  const res = await shiprocketFetch('/orders/create/adhoc', { method: 'POST', body: JSON.stringify(shiprocketOrderBody(o, cfg, app, inv)) }, cfg, {
    fetchImpl: opts.fetchImpl,
    timeoutMs: 15_000,
  })
  const body = (await res.json().catch(() => null)) as CreateReply | null
  if (!res.ok || typeof body?.order_id !== 'number') throw new Error(replyError(res.status, body))

  const awb = body.awb_code?.trim() || null
  must(
    await db()
      .from('orders')
      .update({
        shiprocket_order_id: body.order_id,
        shiprocket_shipment_id: typeof body.shipment_id === 'number' ? body.shipment_id : null,
        shiprocket_at: new Date().toISOString(),
        ...(awb ? { tracking_no: awb, tracking_url: trackingUrlFor(awb), courier: body.courier_name?.trim() || null } : {}),
      })
      .eq('id', o.id)
      .is('shiprocket_at', null),
    'save shiprocket order',
  )
  must(
    await db()
      .from('order_events')
      .insert({ order_id: o.id, type: 'shiprocket_created', source, actor: actor ?? null, detail: { shiprocket_order_id: body.order_id, shipment_id: body.shipment_id ?? null } }),
    'insert event',
  )
  log('shiprocket_order_created', { order_no: o.order_no, shiprocket_order_id: body.order_id })
  return 'sent'
}

// ── Tracking webhook ─────────────────────────────────────────────────────────

export type CourierEvent = {
  awb: string | null
  courierName: string | null
  /** Shiprocket's label, upper-case: "IN TRANSIT", "DELIVERED", … */
  status: string
  /** ISO instant of the event, when Shiprocket gives it. */
  statusAt: string | null
  /** ISO instant of the courier's delivery estimate, when given. */
  etd: string | null
  srOrderId: number | null
  /** The order id we created it with (our order number), possibly with a prefix. */
  channelOrderId: string | null
  /** The courier's own tracking page (default: Shiprocket's page for the AWB). */
  trackingUrl?: string | null
}

/**
 * Shiprocket's times are IST, as "23 05 2023 11:43:52" (current_timestamp) or "2023-05-23 15:40:19".
 * Returns an ISO instant, or null.
 */
export function istToIso(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const s = raw.trim()
  const dmy = /^(\d{2})[ -/](\d{2})[ -/](\d{4})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s)
  const ymd = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s)
  let y: string, mo: string, d: string, h = '00', mi = '00', se = '00'
  if (dmy) [, d, mo, y, h, mi, se = '00'] = dmy
  else if (ymd) [, y, mo, d, h = '00', mi = '00', se = '00'] = ymd
  else return null
  const t = Date.parse(`${y}-${mo}-${d}T${h}:${mi}:${se}+05:30`)
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}

/** The webhook body → the event, or null if it carries no status (e.g. Shiprocket's test ping). */
export function parseCourierEvent(body: unknown): CourierEvent | null {
  if (!body || typeof body !== 'object') return null
  const b = body as Record<string, unknown>
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null)
  const status = (str(b.current_status) ?? str(b.shipment_status))?.toUpperCase().replace(/_/g, ' ').replace(/\s+/g, ' ')
  if (!status) return null
  const sr = Number(b.sr_order_id)
  return {
    awb: str(b.awb),
    courierName: str(b.courier_name),
    status,
    statusAt: istToIso(b.current_timestamp),
    etd: istToIso(b.etd),
    srOrderId: Number.isSafeInteger(sr) && sr > 0 ? sr : null,
    channelOrderId: str(b.order_id),
  }
}

export type Stage = Exclude<FulfilmentStatus, 'new'> | 'problem'

/** Which step of our order flow a Shiprocket status means (null: no change, e.g. "NEW"). */
export function stageFor(status: string): Stage | null {
  const s = status.toUpperCase()
  if (/^RTO\b|CANCEL|\bLOST\b|DAMAGE|DESTROY|UNDELIVERED|DISPOSED|PICKUP EXCEPTION/.test(s)) return 'problem'
  if (s === 'DELIVERED') return 'delivered'
  if (/PICKED UP|^SHIPPED$|TRANSIT|OUT FOR DELIVERY|DESTINATION|REACHED|MISROUTED|DELAYED/.test(s)) return 'shipped'
  if (/AWB ASSIGNED|LABEL GENERATED|PICKUP (SCHEDULED|GENERATED|QUEUED|RESCHEDULED)|MANIFEST|OUT FOR PICKUP|READY TO SHIP/.test(s)) return 'packed'
  return null
}

/** Find the order an event is about: Shiprocket's order id, then the AWB, then our order number. */
export async function findOrderForEvent(ev: CourierEvent): Promise<OrderRow | null> {
  const one = async (col: string, val: string | number) => must(await db().from('orders').select('*').eq(col, val).limit(1).maybeSingle(), 'find order') as OrderRow | null
  if (ev.srOrderId) {
    const o = await one('shiprocket_order_id', ev.srOrderId)
    if (o) return o
  }
  if (ev.awb) {
    const o = await one('tracking_no', ev.awb)
    if (o) return o
  }
  const no = ev.channelOrderId?.match(/VC-\d{6}/)?.[0]
  return no ? one('order_no', no) : null
}
