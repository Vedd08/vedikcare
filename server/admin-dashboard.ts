/**
 * Admin dashboard figures. summarize() is pure (unit-tested); loadDashboard() fetches the rows.
 * Revenue counts paid orders by the day they were paid (IST), net of refunds.
 */
import type { DashboardData, DashboardRange, Kpi } from '../src/shared/dashboard.js'
import { realOnly } from './admin-orders.js'
import { db, must } from './db.js'

export type DashRow = {
  id: string
  order_no: string
  created_at: string
  paid_at: string | null
  payment_status: 'created' | 'paid' | 'cod' | 'failed' | 'abandoned' | 'refunded' | 'partially_refunded'
  fulfilment_status: 'new' | 'packed' | 'shipped' | 'delivered'
  qty: number
  total_paise: number
  refunded_paise: number
  coupon_code: string | null
  coupon_discount_paise: number
  state: string
  city: string
  name: string
  email: string
  payment_method: string | null
  needs_review: boolean
  public_token: string
}

const DAY = 86_400_000
const IST = 330 * 60_000
const PAID = new Set(['paid', 'refunded', 'partially_refunded'])

/** IST calendar date of an instant: "2026-12-07" */
export const istDate = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10)
/** Start of the IST day containing `ms`, as epoch ms */
const istDayStart = (ms: number) => Math.floor((ms + IST) / DAY) * DAY - IST

export function summarize(rows: DashRow[], days: DashboardRange, now = Date.now(), live?: { pipeline: DashboardData['pipeline']; attention: Pick<DashboardData['attention'], 'needsReview' | 'toPack' | 'inTransit'> }): DashboardData {
  const todayStart = istDayStart(now)
  const start = todayStart - (days - 1) * DAY
  const prevStart = start - days * DAY

  const inRange = (iso: string | null, a: number, b: number) => {
    if (!iso) return false
    const t = Date.parse(iso)
    return t >= a && t < b
  }
  const period = (a: number, b: number) => {
    const paid = rows.filter((r) => PAID.has(r.payment_status) && inRange(r.paid_at, a, b))
    const started = rows.filter((r) => inRange(r.created_at, a, b))
    const gross = paid.reduce((n, r) => n + r.total_paise, 0)
    const refunds = paid.reduce((n, r) => n + r.refunded_paise, 0)
    const paidStarted = started.filter((r) => PAID.has(r.payment_status)).length
    return {
      paid,
      started,
      netRevenue: gross - refunds,
      refunds,
      orders: paid.length,
      avg: paid.length ? Math.round(gross / paid.length) : 0,
      boxes: paid.reduce((n, r) => n + r.qty, 0),
      conversion: started.length ? paidStarted / started.length : 0,
      customers: new Set(paid.map((r) => r.email.toLowerCase())).size,
      coupon: paid.reduce((n, r) => n + r.coupon_discount_paise, 0),
    }
  }
  const end = todayStart + DAY
  const cur = period(start, end)
  const prev = period(prevStart, start)
  const k = (a: number, b: number): Kpi => ({ value: a, previous: b })

  const series = Array.from({ length: days }, (_, i) => ({ date: istDate(start + i * DAY), revenuePaise: 0, orders: 0 }))
  for (const r of cur.paid) {
    const i = Math.floor((istDayStart(Date.parse(r.paid_at as string)) - start) / DAY)
    const p = series[i]
    if (!p) continue
    p.revenuePaise += r.total_paise - r.refunded_paise
    p.orders += 1
  }

  const group = <K extends string>(items: DashRow[], key: (r: DashRow) => K | null) => {
    const m = new Map<K, DashRow[]>()
    for (const r of items) {
      const kk = key(r)
      if (kk === null) continue
      m.set(kk, [...(m.get(kk) ?? []), r])
    }
    return [...m.entries()]
  }
  const net = (rs: DashRow[]) => rs.reduce((n, r) => n + r.total_paise - r.refunded_paise, 0)

  const states = group(cur.paid, (r) => r.state || 'Unknown')
    .map(([state, rs]) => ({ state, orders: rs.length, revenuePaise: net(rs) }))
    .sort((a, b) => b.revenuePaise - a.revenuePaise)
  const methods = group(cur.paid, (r) => r.payment_method || 'other')
    .map(([method, rs]) => ({ method, orders: rs.length }))
    .sort((a, b) => b.orders - a.orders)
  const coupons = group(cur.paid, (r) => r.coupon_code)
    .map(([code, rs]) => ({ code, orders: rs.length, discountPaise: rs.reduce((n, r) => n + r.coupon_discount_paise, 0), revenuePaise: net(rs) }))
    .sort((a, b) => b.orders - a.orders)

  // Repeat customers: in this period, people with more than one paid order ever (within the rows loaded).
  const allPaid = rows.filter((r) => PAID.has(r.payment_status))
  const counts = new Map<string, number>()
  for (const r of allPaid) counts.set(r.email.toLowerCase(), (counts.get(r.email.toLowerCase()) ?? 0) + 1)
  const repeatCustomers = new Set(cur.paid.map((r) => r.email.toLowerCase()).filter((e) => (counts.get(e) ?? 0) > 1)).size

  const pipeline = live?.pipeline ?? { new: 0, packed: 0, shipped: 0, delivered: 0 }
  if (!live) for (const r of rows) if (r.payment_status === 'paid' || r.payment_status === 'cod') pipeline[r.fulfilment_status] += 1

  const today = cur.paid.filter((r) => Date.parse(r.paid_at as string) >= todayStart)
  // Cash-on-delivery orders placed today and not delivered yet: orders, but no money in yet.
  const codToday = rows.filter((r) => r.payment_status === 'cod' && Date.parse(r.created_at) >= todayStart)

  return {
    days,
    from: istDate(start),
    to: istDate(todayStart),
    kpis: {
      netRevenuePaise: k(cur.netRevenue, prev.netRevenue),
      paidOrders: k(cur.orders, prev.orders),
      avgOrderPaise: k(cur.avg, prev.avg),
      boxes: k(cur.boxes, prev.boxes),
      conversion: k(cur.conversion, prev.conversion),
      customers: k(cur.customers, prev.customers),
      refundsPaise: k(cur.refunds, prev.refunds),
      couponDiscountPaise: k(cur.coupon, prev.coupon),
    },
    series,
    pipeline,
    attention: {
      needsReview: live?.attention.needsReview ?? rows.filter((r) => r.needs_review).length,
      toPack: live?.attention.toPack ?? pipeline.new,
      inTransit: live?.attention.inTransit ?? pipeline.shipped,
      abandonedInRange: cur.started.filter((r) => r.payment_status === 'abandoned').length,
      failedInRange: cur.started.filter((r) => r.payment_status === 'failed').length,
    },
    today: { orders: today.length + codToday.length, revenuePaise: net(today), codOrders: codToday.length, codToCollectPaise: codToday.reduce((n, r) => n + r.total_paise, 0) },
    states: states.slice(0, 8),
    methods,
    coupons: coupons.slice(0, 8),
    repeatCustomers,
    recent: [...rows]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .slice(0, 8)
      .map((r) => ({
        id: r.id,
        orderNo: r.order_no,
        createdAt: r.created_at,
        name: r.name,
        city: r.city,
        totalPaise: r.total_paise,
        paymentStatus: r.payment_status,
        fulfilmentStatus: r.fulfilment_status,
        couponCode: r.coupon_code,
        token: r.public_token,
      })),
  }
}

const COLS =
  'id, order_no, created_at, paid_at, payment_status, fulfilment_status, qty, total_paise, refunded_paise, coupon_code, coupon_discount_paise, state, city, name, email, payment_method, needs_review, public_token'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Query = any

export async function loadDashboard(days: DashboardRange, now = Date.now()): Promise<DashboardData> {
  const since = new Date(istDayStart(now) - (2 * days - 1) * DAY).toISOString()
  const head = async (build: (q: Query) => Query) => {
    const r = await build(realOnly(db().from('orders').select('id', { count: 'exact', head: true })))
    if (r.error) throw new Error(r.error.message)
    return (r.count ?? 0) as number
  }
  // In the pipeline: paid online, or cash on delivery (sales count COD once it is collected).
  const paidNow = (q: Query) => q.in('payment_status', ['paid', 'cod'])
  const [rows, fNew, fPacked, fShipped, fDelivered, needsReview] = await Promise.all([
    realOnly(db().from('orders').select(COLS)).or(`created_at.gte.${since},paid_at.gte.${since}`).order('created_at', { ascending: false }).limit(20_000),
    head((q) => paidNow(q).eq('fulfilment_status', 'new')),
    head((q) => paidNow(q).eq('fulfilment_status', 'packed')),
    head((q) => paidNow(q).eq('fulfilment_status', 'shipped')),
    head((q) => paidNow(q).eq('fulfilment_status', 'delivered')),
    head((q) => q.eq('needs_review', true)),
  ])
  const data = must(rows, 'dashboard orders') as DashRow[]
  const pipeline = { new: fNew, packed: fPacked, shipped: fShipped, delivered: fDelivered }
  return summarize(data, days, now, { pipeline, attention: { needsReview, toPack: fNew, inTransit: fShipped } })
}
