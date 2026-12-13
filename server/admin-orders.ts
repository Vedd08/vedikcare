/**
 * Admin order queries: tabs, search, date range, pagination, counts, today's stats, CSV.
 */
import { paymentsLive } from './config.js'
import { db, must } from './db.js'
import type { OrderRow } from './types.js'

export const TABS = ['all', 'new', 'packed', 'shipped', 'delivered', 'failed', 'refunded'] as const
export type Tab = (typeof TABS)[number]
export type FailedChip = 'all' | 'failed' | 'abandoned'

export type ListParams = {
  tab: Tab
  chip: FailedChip
  q: string
  from: string | null // ISO
  to: string | null // ISO (exclusive)
  page: number
  pageSize: number
}

export const LIST_COLUMNS =
  'id, order_no, created_at, paid_at, name, city, state, state_code, qty, total_paise, refunded_paise, coupon_code, payment_status, fulfilment_status, gstin, needs_review, credit_note_required, public_token, courier, tracking_no'

export function parseListParams(url: URL): ListParams {
  const tab = (TABS as readonly string[]).includes(url.searchParams.get('tab') ?? '') ? (url.searchParams.get('tab') as Tab) : 'all'
  const chipRaw = url.searchParams.get('chip')
  const chip: FailedChip = chipRaw === 'failed' || chipRaw === 'abandoned' ? chipRaw : 'all'
  const iso = (k: string) => {
    const v = url.searchParams.get(k)
    return v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null
  }
  const page = Math.max(1, Math.min(10_000, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1))
  const pageSize = Math.max(5, Math.min(100, Number.parseInt(url.searchParams.get('pageSize') ?? '20', 10) || 20))
  // Search is used inside a PostgREST or() filter, so allow only safe characters.
  const q = (url.searchParams.get('q') ?? '').replace(/[^\p{L}\p{N} @.+-]/gu, '').trim().slice(0, 60)
  return { tab, chip, q, from: iso('from'), to: iso('to'), page, pageSize }
}

// supabase-js filter builder (kept loose: it is generic over the selected columns)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Query = any

function applyTab(query: Query, tab: Tab, chip: FailedChip) {
  switch (tab) {
    case 'new':
    case 'packed':
    case 'shipped':
    case 'delivered':
      // Paid online, or cash on delivery (confirmed; paid when delivered).
      return query.in('payment_status', ['paid', 'cod']).eq('fulfilment_status', tab)
    case 'failed':
      return chip === 'all' ? query.in('payment_status', ['failed', 'abandoned']) : query.eq('payment_status', chip)
    case 'refunded':
      return query.in('payment_status', ['refunded', 'partially_refunded'])
    default:
      return query
  }
}

/**
 * Once payments are live, test-mode orders (placed while testing) stay out of the lists, counts,
 * stats, dashboard and CSV: they would look like real sales. They are still in the database, and an
 * order link (e.g. from an old email) still opens them.
 */
export function realOnly(query: Query, live = paymentsLive()) {
  return live ? query.eq('is_test', false) : query
}

function applyFilters(query: Query, p: Pick<ListParams, 'q' | 'from' | 'to'>) {
  query = realOnly(query)
  if (p.from) query = query.gte('created_at', p.from)
  if (p.to) query = query.lt('created_at', p.to)
  if (p.q) {
    const digits = p.q.replace(/\D/g, '')
    const parts = [`order_no.ilike.%${p.q}%`, `name.ilike.%${p.q}%`, `email.ilike.%${p.q}%`, `tracking_no.ilike.%${p.q}%`]
    if (digits.length >= 3) parts.push(`mobile.ilike.%${digits}%`)
    query = query.or(parts.join(','))
  }
  return query
}

export async function listOrders(p: ListParams) {
  const offset = (p.page - 1) * p.pageSize
  let rowsQ = db().from('orders').select(LIST_COLUMNS, { count: 'exact' })
  rowsQ = applyFilters(applyTab(rowsQ, p.tab, p.chip), p).order('created_at', { ascending: false }).range(offset, offset + p.pageSize - 1)

  const countFor = async (tab: Tab, chip: FailedChip = 'all') => {
    const q = applyFilters(applyTab(db().from('orders').select('id', { count: 'exact', head: true }), tab, chip), p)
    const r = await q
    if (r.error) throw new Error(`count ${tab}: ${r.error.message}`)
    return r.count ?? 0
  }

  const [rows, ...counts] = await Promise.all([
    rowsQ,
    ...TABS.map((t) => countFor(t)),
    countFor('failed', 'failed'),
    countFor('failed', 'abandoned'),
  ])
  if (rows.error) throw new Error(`list orders: ${rows.error.message}`)
  const tabCounts = Object.fromEntries(TABS.map((t, i) => [t, counts[i] as number])) as Record<Tab, number>
  return {
    rows: rows.data as Partial<OrderRow>[],
    total: rows.count ?? 0,
    page: p.page,
    pageSize: p.pageSize,
    counts: tabCounts,
    chipCounts: { failed: counts[TABS.length] as number, abandoned: counts[TABS.length + 1] as number },
  }
}

/**
 * Unpaid orders older than 30 minutes → Abandoned. The daily cron does this too; running it when an
 * admin page loads keeps the lists and counts current between cron runs. Never blocks the page.
 */
export async function abandonStaleOrders() {
  const r = await db().rpc('abandon_stale_orders', { p_minutes: 30 })
  if (r.error) console.warn('abandon_stale_orders failed:', r.error.message)
}

/** Start of today in IST as an ISO instant. */
export function istStartOfDay(now = new Date()) {
  const ist = new Date(now.getTime() + 330 * 60_000)
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 330 * 60_000).toISOString()
}

/**
 * Orders-page cards. Orders today = confirmed orders placed today, online and cash on delivery.
 * Revenue today = money received today (online payments, COD collected on delivery), after refunds;
 * COD orders placed today and not yet delivered are reported apart, as cash still to collect.
 */
export async function todayStats() {
  const since = istStartOfDay()
  const [paidToday, placedToday] = await Promise.all([
    realOnly(db().from('orders').select('total_paise, refunded_paise').gte('paid_at', since).in('payment_status', ['paid', 'refunded', 'partially_refunded'])),
    realOnly(db().from('orders').select('total_paise, payment_status').gte('created_at', since).in('payment_status', ['paid', 'cod', 'refunded', 'partially_refunded'])),
  ]).then(([a, b]) => [must(a, 'stats paid') as { total_paise: number; refunded_paise: number }[], must(b, 'stats placed') as { total_paise: number; payment_status: string }[]] as const)
  const codToday = placedToday.filter((o) => o.payment_status === 'cod')
  const head = async (build: (q: Query) => Query) => {
    const r = await build(realOnly(db().from('orders').select('id', { count: 'exact', head: true })))
    if (r.error) throw new Error(r.error.message)
    return r.count ?? 0
  }
  const [toPack, inTransit, needsReview] = await Promise.all([
    head((q) => q.in('payment_status', ['paid', 'cod']).eq('fulfilment_status', 'new')),
    head((q) => q.in('payment_status', ['paid', 'cod']).eq('fulfilment_status', 'shipped')),
    head((q) => q.eq('needs_review', true)),
  ])
  return {
    ordersToday: placedToday.length,
    codOrdersToday: codToday.length,
    revenueTodayPaise: paidToday.reduce((n, o) => n + o.total_paise - o.refunded_paise, 0),
    codToCollectTodayPaise: codToday.reduce((n, o) => n + o.total_paise, 0),
    toPack,
    inTransit,
    needsReview,
  }
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v)
  // Neutralise spreadsheet formulas and quote everything.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return `"${safe.replace(/"/g, '""')}"`
}
const rupees = (p: number | null | undefined) => (p === null || p === undefined ? '' : (p / 100).toFixed(2))

export async function exportCsv(p: ListParams) {
  let q = db()
    .from('orders')
    .select('order_no, created_at, paid_at, payment_status, fulfilment_status, name, email, mobile, line1, line2, landmark, city, state, pincode, gstin, business_name, qty, subtotal_paise, discount_paise, coupon_code, coupon_discount_paise, shipping_paise, cod_fee_paise, total_paise, refunded_paise, razorpay_payment_id, payment_method, courier, tracking_no, needs_review, credit_note_required, invoices(invoice_no)')
  q = applyFilters(applyTab(q, p.tab, p.chip), p).order('created_at', { ascending: false }).limit(5000)
  const rows = must(await q, 'export') as (OrderRow & { invoices: { invoice_no: string } | { invoice_no: string }[] | null })[]
  const header = ['Order', 'Created (IST)', 'Paid (IST)', 'Payment', 'Fulfilment', 'Name', 'Email', 'Mobile', 'Address line 1', 'Address line 2', 'Landmark', 'City', 'State', 'Pincode', 'GSTIN', 'Business name', 'Qty', 'Subtotal (₹)', 'Discount (₹)', 'Coupon', 'Coupon discount (₹)', 'Shipping (₹)', 'COD charge (₹)', 'Total (₹)', 'Refunded (₹)', 'Razorpay payment', 'Method', 'Courier', 'Tracking', 'Needs review', 'Credit note required', 'Invoice']
  const ist = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false }) : '')
  const lines = rows.map((o) => {
    const inv = Array.isArray(o.invoices) ? o.invoices[0] : o.invoices
    return [
      o.order_no, ist(o.created_at), ist(o.paid_at), o.payment_status, o.payment_status === 'paid' || o.payment_status === 'cod' ? o.fulfilment_status : '', o.name, o.email, o.mobile, o.line1, o.line2, o.landmark,
      o.city, o.state, o.pincode, o.gstin, o.business_name, o.qty, rupees(o.subtotal_paise), rupees(o.discount_paise), o.coupon_code, rupees(o.coupon_discount_paise), rupees(o.shipping_paise), rupees(o.cod_fee_paise), rupees(o.total_paise),
      rupees(o.refunded_paise), o.razorpay_payment_id, o.payment_method, o.courier, o.tracking_no, o.needs_review ? 'yes' : '', o.credit_note_required ? 'yes' : '', inv?.invoice_no ?? '',
    ].map(csvCell).join(',')
  })
  // BOM so Excel opens UTF-8 (₹, names) correctly.
  return '﻿' + [header.map(csvCell).join(','), ...lines].join('\r\n') + '\r\n'
}
