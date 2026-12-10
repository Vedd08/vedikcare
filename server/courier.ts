/**
 * What the courier side of the site shares, whatever the partner: the shipping quote, the tracking
 * event, which step of our order flow a courier status means, and finding the order an event is about.
 * The partner itself is Shadowfax (server/shadowfax.ts).
 */
import { db, must } from './db.js'
import type { FulfilmentStatus, OrderRow } from './types.js'

export const SKU = 'VC-CHOC-28'

/** Paid online, or confirmed for cash on delivery: ready to ship. */
export const shippable = (o: Pick<OrderRow, 'payment_status'>) => o.payment_status === 'paid' || o.payment_status === 'cod'

export type Quote = {
  /** What the customer pays for shipping (whole rupees, in paise). */
  paise: number
  courierName: string
  /** Estimated days in transit, when the courier gives it. */
  etdDays: number | null
  /** Estimated delivery date, YYYY-MM-DD, when the courier gives it. */
  etdDate: string | null
  /** The courier collects cash on delivery at this pincode. */
  cod: boolean
}
export type QuoteResult = { status: 'ok'; quote: Quote } | { status: 'not_serviceable' } | { status: 'unavailable' }

export type CourierEvent = {
  awb: string | null
  courierName: string | null
  /** The status as a label our flow understands, upper-case: "IN TRANSIT", "DELIVERED", … */
  status: string
  /** ISO instant of the event, when given. */
  statusAt: string | null
  /** ISO instant of the courier's delivery estimate, when given. */
  etd: string | null
  /** The order id we booked it with (our order number), possibly with a prefix. */
  channelOrderId: string | null
  /** The courier's tracking page for the AWB. */
  trackingUrl: string | null
}

export type Stage = Exclude<FulfilmentStatus, 'new'> | 'problem'

/** Which step of our order flow a courier status means (null: no change, e.g. "NEW"). */
export function stageFor(status: string): Stage | null {
  const s = status.toUpperCase()
  if (/^RTO\b|CANCEL|\bLOST\b|DAMAGE|DESTROY|UNDELIVERED|DISPOSED|PICKUP EXCEPTION/.test(s)) return 'problem'
  if (s === 'DELIVERED') return 'delivered'
  if (/PICKED UP|^SHIPPED$|TRANSIT|OUT FOR DELIVERY|DESTINATION|REACHED|MISROUTED|DELAYED/.test(s)) return 'shipped'
  if (/AWB ASSIGNED|LABEL GENERATED|PICKUP (SCHEDULED|GENERATED|QUEUED|RESCHEDULED)|MANIFEST|OUT FOR PICKUP|READY TO SHIP/.test(s)) return 'packed'
  return null
}

/** Find the order an event is about: by the AWB, then by our order number. */
export async function findOrderForEvent(ev: Pick<CourierEvent, 'awb' | 'channelOrderId'>): Promise<OrderRow | null> {
  const one = async (col: string, val: string) => must(await db().from('orders').select('*').eq(col, val).limit(1).maybeSingle(), 'find order') as OrderRow | null
  if (ev.awb) {
    const o = await one('tracking_no', ev.awb)
    if (o) return o
  }
  const no = ev.channelOrderId?.match(/VC-\d{6}/)?.[0]
  return no ? one('order_no', no) : null
}
