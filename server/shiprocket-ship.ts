/**
 * Shiprocket's "Ship Now", done by the site: for an order already created in Shiprocket, assign the
 * courier (AWB) and schedule the pickup. On when SHIPROCKET_AUTO_SHIP=true: each paid order then goes
 * from payment to a booked pickup without anyone opening the Shiprocket panel. The courier's charge
 * comes out of the Shiprocket wallet; if the wallet is short (or Shiprocket refuses for any other
 * reason) the admins get an email and the order waits in Shiprocket → Orders → New as before.
 * API reference: https://apidocs.shiprocket.in/ (Couriers → Generate AWB, Generate Pickup, Generate Label).
 */
import { loadConfig, type Config } from './config.js'
import { applyCourierEvent } from './courier-events.js'
import { db, must } from './db.js'
import { adminShipFailed } from './emails.js'
import { log } from './http.js'
import { sendMail } from './mail.js'
import { quoteShipping, shiprocketConfig, shiprocketFetch, type ShiprocketConfig } from './shiprocket.js'
import { shippable, trackingUrlFor } from './shiprocket-orders.js'
import type { OrderRow } from './types.js'

type Opts = { cfg?: ShiprocketConfig | null; fetchImpl?: typeof fetch }
type Reply = Record<string, unknown> & {
  message?: string
  errors?: Record<string, string[] | string>
  response?: { data?: Record<string, unknown>; pickup_scheduled_date?: string | null } & Record<string, unknown>
}

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

/** Shiprocket's reason, from wherever this endpoint puts it. */
function reason(body: Reply | null) {
  const fields = body?.errors ? Object.values(body.errors).flat().join(' ') : ''
  const data = body?.response?.data
  return (text(data?.awb_assign_error) ?? text(fields) ?? text(body?.message) ?? text(data?.message) ?? 'no details').slice(0, 200)
}

async function call(path: string, payload: unknown, cfg: ShiprocketConfig, fetchImpl?: typeof fetch) {
  const res = await shiprocketFetch(path, { method: 'POST', body: JSON.stringify(payload) }, cfg, { fetchImpl, timeoutMs: 20_000 })
  return { res, body: (await res.json().catch(() => null)) as Reply | null }
}

/** Should the site book the courier for this order now? */
export function autoShipDue(o: Pick<OrderRow, 'payment_status' | 'shiprocket_shipment_id' | 'fulfilment_status' | 'is_test'>, cfg: ShiprocketConfig | null) {
  if (!cfg?.autoShip || !shippable(o) || !o.shiprocket_shipment_id || o.fulfilment_status !== 'new') return false
  return !o.is_test || cfg.sendOrders === 'all'
}

/** Assign a courier: the given one, or (null) the one the account's courier priority picks. */
export async function assignAwb(shipmentId: number, courierId: number | null, cfg: ShiprocketConfig, fetchImpl?: typeof fetch) {
  const { res, body } = await call('/courier/assign/awb', { shipment_id: shipmentId, ...(courierId ? { courier_id: courierId } : {}) }, cfg, fetchImpl)
  const data = body?.response?.data
  const awb = text(data?.awb_code) ?? text(body?.awb_code)
  if (!res.ok || body?.awb_assign_status === 0 || !awb) throw new Error(`Shiprocket could not assign a courier (${res.status}): ${reason(body)}`)
  return { awb, courierName: text(data?.courier_name) ?? text(body?.courier_name) }
}

/** Book the courier's pickup (Shiprocket picks the next available slot). */
export async function schedulePickup(shipmentId: number, cfg: ShiprocketConfig, fetchImpl?: typeof fetch) {
  const { res, body } = await call('/courier/generate/pickup', { shipment_id: [shipmentId] }, cfg, fetchImpl)
  if (/already in pickup queue/i.test(reason(body))) return { date: null }
  const date = text(body?.response?.pickup_scheduled_date)
  if (!res.ok || !(body?.pickup_status === 1 || date)) throw new Error(`Shiprocket could not schedule the pickup (${res.status}): ${reason(body)}`)
  return { date }
}

/** The printable shipping label (PDF link) for a shipment that has its AWB. */
export async function shippingLabel(shipmentId: number, opts: Opts = {}) {
  const cfg = opts.cfg === undefined ? shiprocketConfig() : opts.cfg
  if (!cfg) throw new Error('Shiprocket is not connected')
  const { res, body } = await call('/courier/generate/label', { shipment_id: [shipmentId] }, cfg, opts.fetchImpl)
  const url = text(body?.label_url)
  if (!res.ok || !url) throw new Error(`Shiprocket could not make the label (${res.status}): ${reason(body)}`)
  return url
}

const event = async (orderId: string, type: string, source: 'system' | 'admin', detail: Record<string, unknown>, actor?: string) =>
  must(await db().from('order_events').insert({ order_id: orderId, type, source, actor: actor ?? null, detail }), 'insert event')

export type ShipResult = 'shipped' | 'off' | 'not_ready'

/**
 * Assign the courier (unless the order already has its AWB) and schedule the pickup; the order is
 * then Packed on the website (the customer gets the usual email). Throws with Shiprocket's reason.
 */
export async function shipOrder(o: OrderRow, app: Config, source: 'system' | 'admin', actor?: string, opts: Opts = {}): Promise<ShipResult> {
  const cfg = opts.cfg === undefined ? shiprocketConfig() : opts.cfg
  if (!cfg) return 'off'
  if (!shippable(o) || !o.shiprocket_shipment_id || o.fulfilment_status !== 'new') return 'not_ready'
  const shipmentId = o.shiprocket_shipment_id
  let awb = o.tracking_no
  let courierName = o.courier
  if (!awb) {
    // Prepaid: the courier the customer's shipping price came from. Cash on delivery (the quote is for
    // prepaid couriers), or if that courier refuses: whichever the account's courier priority picks.
    const q = o.payment_method === 'cod' ? null : await quoteShipping(o.pincode, o.qty, { cfg, fetchImpl: opts.fetchImpl })
    const courierId = q?.status === 'ok' ? q.quote.courierId : null
    const got = await assignAwb(shipmentId, courierId, cfg, opts.fetchImpl).catch((err) => {
      if (!courierId) throw err
      log('shiprocket_awb_retry', { order_no: o.order_no, message: err instanceof Error ? err.message.slice(0, 160) : 'error' })
      return assignAwb(shipmentId, null, cfg, opts.fetchImpl)
    })
    awb = got.awb
    courierName = got.courierName
    must(await db().from('orders').update({ tracking_no: awb, tracking_url: trackingUrlFor(awb), courier: courierName }).eq('id', o.id), 'save awb')
    await event(o.id, 'shiprocket_awb', source, { awb, courier: courierName }, actor)
  }
  const pickup = await schedulePickup(shipmentId, cfg, opts.fetchImpl)
  await event(o.id, 'shiprocket_pickup', source, { pickup_date: pickup.date }, actor)
  log('shiprocket_shipped', { order_no: o.order_no, awb, pickup: pickup.date ?? undefined })
  // Same path as Shiprocket's own webhook: Packed, courier + AWB saved, customer emailed.
  await applyCourierEvent(
    { awb, courierName, status: 'PICKUP SCHEDULED', statusAt: new Date().toISOString(), etd: null, srOrderId: o.shiprocket_order_id, channelOrderId: o.order_no },
    app,
  )
  return 'shipped'
}

/**
 * The automatic step (after payment, and the daily retry): ship if due; never throws. On failure the
 * admins are emailed (once a day at most per order) and the admin page shows the reason.
 */
export async function autoShip(o: OrderRow, app: Config = loadConfig()): Promise<'shipped' | 'skipped' | 'failed'> {
  const cfg = shiprocketConfig()
  if (!autoShipDue(o, cfg)) return 'skipped'
  try {
    return (await shipOrder(o, app, 'system', undefined, { cfg })) === 'shipped' ? 'shipped' : 'skipped'
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 300) : 'unknown error'
    log('shiprocket_ship_failed', { order_no: o.order_no, message })
    await event(o.id, 'shiprocket_ship_failed', 'system', { message }).catch(() => {})
    if (app.adminAlertEmails.length) {
      const day = new Date().toISOString().slice(0, 10)
      await sendMail({ to: app.adminAlertEmails, ...adminShipFailed(o, message, app), idempotencyKey: `order-${o.id}-ship-failed-${day}` }).catch((e) =>
        log('ship_failed_email_failed', { order_no: o.order_no, message: e instanceof Error ? e.message.slice(0, 160) : 'error' }),
      )
    }
    return 'failed'
  }
}
