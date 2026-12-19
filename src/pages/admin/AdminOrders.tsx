import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { adminFetch, adminJson } from '../../admin/client'
import { formatPaise } from '../../content/site'
import { GST_REGISTERED } from '../../lib/features'
import { LIVE_SHIPPING } from '../../lib/shipping'
import { useAdmin, type EmailService } from './context'
import { AdminPage, TrackButtons } from './ui'

// ── Types (mirror /api/admin/*) ──────────────────────────────────────────────
type PaymentStatus = 'created' | 'paid' | 'cod' | 'failed' | 'abandoned' | 'refunded' | 'partially_refunded'
type Fulfilment = 'new' | 'packed' | 'shipped' | 'delivered'
type Tab = 'all' | 'new' | 'packed' | 'shipped' | 'delivered' | 'failed' | 'refunded'
type Chip = 'all' | 'failed' | 'abandoned'
type Range = 'today' | '7d' | '30d' | 'all'

type Row = {
  id: string
  order_no: string
  created_at: string
  name: string
  city: string
  state: string
  qty: number
  total_paise: number
  refunded_paise: number
  payment_status: PaymentStatus
  fulfilment_status: Fulfilment
  gstin: string | null
  needs_review: boolean
  credit_note_required: boolean
  coupon_code: string | null
  public_token: string
  courier: string | null
  tracking_no: string | null
}
type ListResponse = {
  rows: Row[]
  total: number
  page: number
  pageSize: number
  counts: Record<Tab, number>
  chipCounts: { failed: number; abandoned: number }
  stats: { ordersToday: number; codOrdersToday: number; revenueTodayPaise: number; codToCollectTodayPaise: number; toPack: number; inTransit: number; needsReview: number }
  whatsappEnabled: boolean
  emailService: EmailService
}
type Detail = {
  order: Row & {
    email: string
    mobile: string
    line1: string
    line2: string
    landmark: string
    pincode: string
    business_name: string | null
    razorpay_payment_id: string | null
    payment_method: string | null
    review_reason: string | null
    courier: string | null
    tracking_no: string | null
    tracking_url: string | null
    paid_at: string | null
    failure_code: string | null
    post_payment_error: string | null
    is_test: boolean
    courier_status: string | null
    courier_status_at: string | null
    courier_etd: string | null
    subtotal_paise: number
    coupon_discount_paise: number
    cod_fee_paise: number
  }
  invoice: { invoice_no: string; is_draft: boolean } | null
  refunds: { refund_id: string; amount_paise: number; status: string; created_at: string }[]
  events: { type: string; source: string; detail: Record<string, unknown>; actor: string | null; created_at: string }[]
  /** Shadowfax's test server or the real one (null: Shadowfax not connected) */
  shadowfaxEnv: 'staging' | 'production' | null
}

// ── Labels & styles (AdminOrders.dc.html) ────────────────────────────────────
const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'New' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'failed', label: 'Failed' },
  { key: 'refunded', label: 'Refunded' },
]
const RANGES: { key: Range; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'all', label: 'All time' },
]
const PAY: Record<PaymentStatus, { label: string; style: string }> = {
  paid: { label: 'Paid', style: 'bg-[#DCEFD8] text-[#2F6B2E]' },
  cod: { label: 'COD', style: 'bg-[#FBE7B8] text-[#6B4A06]' },
  failed: { label: 'Failed', style: 'bg-[#F6D9D4] text-[#8E2B1F]' },
  abandoned: { label: 'Abandoned', style: 'bg-[#EEE5D8] text-[#6E4B30]' },
  refunded: { label: 'Refunded', style: 'bg-[#EEE5D8] text-[#5A3B26]' },
  partially_refunded: { label: 'Part refunded', style: 'bg-[#EEE5D8] text-[#5A3B26]' },
  created: { label: 'Awaiting payment', style: 'border border-gold-text/30 bg-transparent text-[#6E4B30]' },
}
const STATUS: Record<Fulfilment | 'none', { label: string; style: string }> = {
  new: { label: 'New', style: 'bg-[#FBE7B8] text-[#6B4A06]' },
  packed: { label: 'Packed', style: 'bg-[#E3D7F2] text-[#4A2D78]' },
  shipped: { label: 'Shipped', style: 'bg-[#D6E6F5] text-[#1F4E79]' },
  delivered: { label: 'Delivered', style: 'bg-[#DCEFD8] text-[#2F6B2E]' },
  none: { label: '—', style: 'bg-[#EEE5D8] text-[#6E4B30]' },
}
/** Vehicle-registration style state codes, as in the design ("Surat, GJ"). */
const ABBR: Record<string, string> = {
  'Andaman and Nicobar Islands': 'AN', 'Andhra Pradesh': 'AP', 'Arunachal Pradesh': 'AR', Assam: 'AS', Bihar: 'BR', Chandigarh: 'CH', Chhattisgarh: 'CG',
  'Dadra and Nagar Haveli and Daman and Diu': 'DD', Delhi: 'DL', Goa: 'GA', Gujarat: 'GJ', Haryana: 'HR', 'Himachal Pradesh': 'HP', 'Jammu and Kashmir': 'JK',
  Jharkhand: 'JH', Karnataka: 'KA', Kerala: 'KL', Ladakh: 'LA', Lakshadweep: 'LD', 'Madhya Pradesh': 'MP', Maharashtra: 'MH', Manipur: 'MN', Meghalaya: 'ML',
  Mizoram: 'MZ', Nagaland: 'NL', Odisha: 'OD', Puducherry: 'PY', Punjab: 'PB', Rajasthan: 'RJ', Sikkim: 'SK', 'Tamil Nadu': 'TN', Telangana: 'TS', Tripura: 'TR',
  'Uttar Pradesh': 'UP', Uttarakhand: 'UK', 'West Bengal': 'WB',
}
const REVIEW_REASONS: Record<string, string> = {
  amount_mismatch: 'a payment arrived for a different amount than this order.',
  currency_mismatch: 'a payment arrived in a different currency.',
  razorpay_order_mismatch: 'a payment referenced a different Razorpay order.',
  second_payment: 'a second payment was captured for this order.',
}
const EVENT_LABELS: Record<string, string> = {
  created: 'Order created', paid: 'Payment received', payment_failed: 'Payment attempt failed', payment_mismatch: 'Payment mismatch — flagged for review',
  abandoned: 'Marked abandoned (no payment in 30 min)', invoice_generated: 'Invoice generated', email_sent: 'Email sent', email_failed: 'Email failed',
  email_not_sent: 'Email NOT sent — no email service set up',
  packed: 'Marked packed', shipped: 'Marked shipped', delivered: 'Marked delivered', refund_processed: 'Refund processed', refund_created: 'Refund created',
  refund_failed: 'Refund failed', post_payment_error: 'Post-payment step failed', whatsapp_sent: 'WhatsApp sent', whatsapp_failed: 'WhatsApp NOT sent', second_payment: 'Second payment captured',
  shiprocket_created: 'Sent to Shiprocket (old)', shiprocket_awb: 'Courier assigned via Shiprocket (old)', shiprocket_pickup: 'Pickup scheduled via Shiprocket (old)',
  shiprocket_ship_failed: 'Shiprocket booking failed (old)', shadowfax_booked: 'Booked with Shadowfax (AWB + pickup)', shadowfax_book_failed: 'Shadowfax booking failed',
  courier_status: 'Courier update', cod_confirmed: 'Cash-on-delivery order confirmed', cod_collected: 'Cash collected on delivery',
}
/** Courier steps come from the courier's tracking webhook, not an admin. */
const eventLabel = (e: Detail['events'][number]) =>
  e.source === 'courier'
    ? `${e.type === 'courier_status' ? 'Courier update' : `${STATUS[e.type as Fulfilment]?.label ?? e.type} (courier)`}${typeof e.detail.status === 'string' ? `: ${e.detail.status.toLowerCase()}` : ''}`
    : `${EVENT_LABELS[e.type] ?? e.type}${e.type === 'whatsapp_failed' && typeof e.detail.reason === 'string' ? ` — ${e.detail.reason}` : ''}`

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
const fmtDate = (iso: string) => dateFmt.format(new Date(iso))
/** Paid online, or cash on delivery (confirmed; paid when delivered): ready to fulfil. */
const shippable = (r: Pick<Row, 'payment_status'>) => r.payment_status === 'paid' || r.payment_status === 'cod'
const statusOf = (r: Pick<Row, 'payment_status' | 'fulfilment_status'>) => (shippable(r) ? STATUS[r.fulfilment_status] : STATUS.none)

function rangeToDates(range: Range): { from?: string; to?: string } {
  if (range === 'all') return {}
  const now = new Date()
  const ist = new Date(now.getTime() + 330 * 60_000)
  const startToday = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 330 * 60_000
  const days = range === 'today' ? 0 : range === '7d' ? 6 : 29
  return { from: new Date(startToday - days * 86_400_000).toISOString() }
}

function Pill({ style, children }: { style: string; children: ReactNode }) {
  return <span className={`adm-pill ${style}`}>{children}</span>
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function AdminOrders() {
  const { notify, handleError, setToPack, setWhatsapp, setEmailService } = useAdmin()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<Tab>('all')
  const [chip, setChip] = useState<Chip>('all')
  const [range, setRange] = useState<Range>('7d')
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [page, setPage] = useState(1)
  const [list, setList] = useState<ListResponse | null>(null)
  const [loadedQs, setLoadedQs] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(params.get('order'))
  const searchId = useId()

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(t)
  }, [query])

  const qs = useMemo(() => {
    const p = new URLSearchParams({ tab, page: String(page), pageSize: '20' })
    if (tab === 'failed' && chip !== 'all') p.set('chip', chip)
    if (debounced) p.set('q', debounced)
    const { from, to } = rangeToDates(range)
    if (from) p.set('from', from)
    if (to) p.set('to', to)
    return p.toString()
  }, [tab, chip, debounced, range, page])

  // The table shows "loading" until the data for the current filters has arrived.
  const loading = loadedQs !== qs

  const load = useCallback(async () => {
    try {
      const data = await adminJson<ListResponse>(`/api/admin/orders?${qs}`)
      setList(data)
      setLoadedQs(qs)
      setToPack(data.stats.toPack)
      setWhatsapp(data.whatsappEnabled)
      setEmailService(data.emailService)
    } catch (err) {
      handleError(err, 'Could not load orders')
    }
  }, [qs, handleError, setToPack, setWhatsapp, setEmailService])

  useEffect(() => {
    const t = window.setTimeout(load, 0)
    return () => clearTimeout(t)
  }, [load])

  // New-order badge + list refresh every 30 s while the tab is visible.
  useEffect(() => {
    const t = window.setInterval(() => document.visibilityState === 'visible' && load(), 30_000)
    return () => clearInterval(t)
  }, [load])

  const select = (id: string | null) => {
    setSelected(id)
    const next = new URLSearchParams(params)
    if (id) next.set('order', id)
    else next.delete('order')
    setParams(next, { replace: true })
  }

  const exportCsv = async () => {
    try {
      const blob = await (await adminFetch(`/api/admin/export?${qs}`)).blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `vedikcare-orders-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(a.href)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed')
    }
  }

  /** Pull the latest status of every open Shadowfax shipment (also done by the daily cron). */
  const [syncing, setSyncing] = useState(false)
  const syncShadowfax = async () => {
    setSyncing(true)
    try {
      const r = await adminJson<{ checked: number; updated: number; missing: number }>('/api/admin/shadowfax/sync', { method: 'POST' })
      notify(
        r.checked === 0
          ? 'No open Shadowfax shipments to check.'
          : `Checked ${r.checked} shipment${r.checked === 1 ? '' : 's'} with Shadowfax${r.missing ? ` (${r.missing} not found there)` : ''}.`,
      )
      await load()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sync failed')
    } finally {
      setSyncing(false)
    }
  }

  const [printing, setPrinting] = useState<string | null>(null)
  const printLabel = async (o: Row) => {
    setPrinting(o.id)
    try {
      await openShippingLabel(o.id, o.order_no)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not open the label')
    } finally {
      setPrinting(null)
    }
  }

  const s = list?.stats
  // ≥1280px the detail panel sits beside the table: drop City (it's in the panel) so every
  // column fits. Below that the panel overlays the page and City stays.
  const cityCls = selected ? 'xl:hidden' : ''
  const pages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1

  return (
    <div className="flex min-w-0 flex-1 flex-col xl:flex-row">
      <AdminPage
        title="Orders"
        sub="Guest orders · paid via Razorpay or cash on delivery"
        actions={
          <>
            <label htmlFor={searchId} className="flex h-11 items-center gap-2 rounded-full border border-gold-text/25 bg-card px-3.5">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6E4B30" strokeWidth="2" strokeLinecap="round">
                <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5" />
              </svg>
              <span className="sr-only">Search orders</span>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
                placeholder="Order #, name, phone, AWB…"
                className="w-[190px] border-0 bg-transparent text-[13.5px] font-medium outline-none placeholder:text-[#7D6450]"
              />
            </label>
            <label className="relative">
              <span className="sr-only">Date range</span>
              <select
                value={range}
                onChange={(e) => {
                  setRange(e.target.value as Range)
                  setPage(1)
                }}
                className="adm-btn adm-btn-ghost h-11 appearance-none pr-9"
              >
                {RANGES.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </select>
              <span aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-brown">
                ▾
              </span>
            </label>
            {LIVE_SHIPPING && (
              <button type="button" className="adm-btn adm-btn-outline h-11" onClick={syncShadowfax} disabled={syncing}>
                {syncing ? 'Syncing…' : 'Sync with Shadowfax'}
              </button>
            )}
            <button type="button" className="adm-btn adm-btn-primary h-11" onClick={exportCsv}>
              Export CSV
            </button>
          </>
        }
      >
        {list?.emailService === 'log' && (
          <div role="alert" className="mb-4 rounded-[16px] border border-[#E7B3A6] bg-[#F6D9D4] px-5 py-3.5 text-sm font-semibold leading-[1.55] text-[#8E2B1F]">
            Emails are not being sent: customers get no order confirmation, invoice or shipping emails. Add <code>RESEND_API_KEY</code> (and a <code>MAIL_FROM</code> on a domain
            verified in Resend) in Vercel → Settings → Environment Variables, then redeploy. Orders placed meanwhile get their confirmation automatically on the next daily run.
          </div>
        )}
        <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
          <Stat
            k="ORDERS TODAY"
            v={s ? String(s.ordersToday) : '…'}
            sub={s && s.codOrdersToday ? `${s.ordersToday - s.codOrdersToday} paid online · ${s.codOrdersToday} cash on delivery` : 'Paid online or cash on delivery'}
          />
          <Stat
            k="REVENUE TODAY"
            v={s ? formatPaise(s.revenueTodayPaise) : '…'}
            sub={s && s.codToCollectTodayPaise ? `Received · + ${formatPaise(s.codToCollectTodayPaise)} COD to collect` : GST_REGISTERED ? 'Received, incl. GST, after refunds' : 'Received, after refunds'}
          />
          <Stat k="TO PACK" v={s ? String(s.toPack) : '…'} sub="New orders (paid or COD)" />
          <Stat k="IN TRANSIT" v={s ? String(s.inTransit) : '…'} sub="Tracking sent" />
        </div>

        {!!s?.needsReview && (
          <div role="status" className="rounded-[16px] border border-[#E2A93B] bg-[#FFF4DA] px-4 py-3 text-[13.5px] font-semibold text-[#6B4A06]">
            {s.needsReview} {s.needsReview === 1 ? 'order needs' : 'orders need'} review — a payment didn’t match its order. Check it in the Razorpay dashboard before fulfilling.
          </div>
        )}

        <div className="overflow-hidden rounded-[22px] border border-gold/28 bg-card">
          <div role="tablist" aria-label="Filter orders" className="flex flex-wrap gap-1 border-b border-gold-text/14 px-3 py-2.5">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                className="adm-tab"
                onClick={() => {
                  setTab(t.key)
                  setChip('all')
                  setPage(1)
                }}
              >
                {t.label} <span className="opacity-70">{list?.counts[t.key] ?? ''}</span>
              </button>
            ))}
          </div>
          {tab === 'failed' && (
            <div className="flex flex-wrap items-center gap-2 border-b border-gold-text/14 px-4 py-2.5" role="group" aria-label="Failed orders filter">
              {(['all', 'failed', 'abandoned'] as Chip[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={chip === c}
                  onClick={() => {
                    setChip(c)
                    setPage(1)
                  }}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold ${chip === c ? 'border-brown bg-brown text-[#FFF3DA]' : 'border-gold-text/30 bg-transparent text-body'}`}
                >
                  {c === 'all' ? 'All' : c === 'failed' ? `Payment failed ${list?.chipCounts.failed ?? ''}` : `Abandoned ${list?.chipCounts.abandoned ?? ''}`}
                </button>
              ))}
              <span className="text-xs font-medium text-muted">Abandoned = no payment within 30 minutes. They get no emails and aren’t counted in sales.</span>
            </div>
          )}
          <div className="relative overflow-x-auto">
            <table className="w-full border-collapse" aria-busy={loading}>
              <thead>
                <tr>
                  {['ORDER', 'DATE', 'CUSTOMER', 'CITY', 'QTY'].map((h) => (
                    <th key={h} scope="col" className={`adm-th ${h === 'CITY' ? cityCls : ''}`}>
                      {h}
                    </th>
                  ))}
                  <th scope="col" className="adm-th text-right">
                    AMOUNT
                  </th>
                  <th scope="col" className="adm-th">
                    PAYMENT
                  </th>
                  <th scope="col" className="adm-th">
                    STATUS
                  </th>
                  <th scope="col" className={`adm-th ${cityCls}`}>
                    <span className="sr-only">Track</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list?.rows.map((o) => {
                  const st = statusOf(o)
                  return (
                    <tr key={o.id} className={o.id === selected || o.order_no === selected ? 'bg-[rgba(201,150,43,.12)]' : ''}>
                      <td className="adm-td">
                        <button
                          type="button"
                          onClick={() => select(o.id)}
                          className="cursor-pointer border-0 bg-transparent p-0 text-[13.5px] font-extrabold text-brown underline underline-offset-[3px]"
                        >
                          {o.order_no}
                        </button>
                        {o.tracking_no && (
                          <span className="mt-0.5 block text-[11.5px] font-semibold text-muted" title={o.courier ? `${o.courier} AWB` : 'AWB'}>
                            {o.tracking_no}
                          </span>
                        )}
                        {labelReady(o) && (
                          <button
                            type="button"
                            disabled={!!printing}
                            onClick={() => printLabel(o)}
                            aria-label={`Print label for ${o.order_no}`}
                            className="mt-1.5 block cursor-pointer rounded-full border border-gold-text/40 bg-transparent px-3 py-1.5 text-xs font-bold text-brown disabled:opacity-60"
                          >
                            {printing === o.id ? 'Opening…' : 'Print label'}
                          </button>
                        )}
                      </td>
                      <td className="adm-td text-muted">{fmtDate(o.created_at)}</td>
                      <td className="adm-td min-w-[140px] !whitespace-normal">
                        <span className="font-bold">{o.name}</span>
                        {o.gstin && <Pill style="ml-1.5 bg-[#EADCC8] text-brown">GST</Pill>}
                        {o.needs_review && <Pill style="ml-1.5 bg-[#FFE2A8] text-[#6B4A06]">Review</Pill>}
                        {o.coupon_code && <Pill style="ml-1.5 bg-[#E3EFD9] text-veg">{o.coupon_code}</Pill>}
                      </td>
                      <td className={`adm-td !whitespace-normal ${cityCls}`}>
                        {o.city}, {ABBR[o.state] ?? o.state}
                      </td>
                      <td className="adm-td">{o.qty}</td>
                      <td className="adm-td text-right font-bold">{formatPaise(o.total_paise)}</td>
                      <td className="adm-td">
                        <Pill style={PAY[o.payment_status].style}>{PAY[o.payment_status].label}</Pill>
                      </td>
                      <td className="adm-td">
                        <Pill style={st.style}>{st.label}</Pill>
                      </td>
                      <td className={`adm-td ${cityCls}`}>
                        <TrackButtons token={o.public_token} orderNo={o.order_no} notify={notify} compact />
                      </td>
                    </tr>
                  )
                })}
                {list && !list.rows.length && (
                  <tr>
                    <td colSpan={9} className="adm-td py-10 text-center text-muted">
                      No orders match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {list && list.total > list.pageSize && (
            <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-gold-text/14 px-4 py-3 text-[13px] font-semibold text-body">
              <span>
                {(page - 1) * list.pageSize + 1}–{Math.min(page * list.pageSize, list.total)} of {list.total}
              </span>
              <span className="flex gap-2">
                <button type="button" className="adm-btn adm-btn-outline !py-2" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  ← Previous
                </button>
                <button type="button" className="adm-btn adm-btn-outline !py-2" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                  Next →
                </button>
              </span>
            </nav>
          )}
        </div>
      </AdminPage>

      {selected && (
        <OrderPanel
          key={selected}
          id={selected}
          whatsapp={list?.whatsappEnabled ?? false}
          onClose={() => select(null)}
          onChanged={(msg) => {
            notify(msg)
            load()
          }}
          onError={notify}
          notify={notify}
        />
      )}
    </div>
  )
}

function Stat({ k, v, sub }: { k: string; v: string; sub: string }) {
  return (
    <div className="rounded-[20px] border border-gold/28 bg-card px-5 py-[18px]">
      <div className="adm-k">{k}</div>
      <div className="mt-2 text-[22px] font-extrabold sm:text-[26px]">{v}</div>
      <div className="mt-0.5 text-xs font-medium text-muted">{sub}</div>
    </div>
  )
}

// ── Shadowfax details (pulled live) ──────────────────────────────────────────
type Tracked = {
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
  history: { at: string | null; statusId: string | null; status: string | null; location: string | null; remarks: string | null }[]
}

/** The shipment as Shadowfax reports it now: its ids, status, rider and scan history. Loading it also updates the order. */
function ShadowfaxDetails({ orderId, onSynced }: { orderId: string; onSynced: (result: string) => void }) {
  const [t, setT] = useState<Tracked | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const synced = useRef(onSynced)
  useEffect(() => {
    synced.current = onSynced
  })

  const fetchNow = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await adminJson<{ tracked: Tracked; result: string }>(`/api/admin/orders/${orderId}/shadowfax`, { method: 'POST' })
      setT(r.tracked)
      synced.current(r.result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach Shadowfax')
    } finally {
      setLoading(false)
    }
  }, [orderId])

  useEffect(() => {
    const id = window.setTimeout(fetchNow, 0)
    return () => clearTimeout(id)
  }, [fetchNow])

  const row = (k: string, v: ReactNode) => (
    <div className="flex justify-between gap-3">
      <span className="text-muted">{k}</span>
      <span className="text-right font-bold text-ink">{v}</span>
    </div>
  )
  return (
    <div className="mt-3 rounded-[10px] border border-gold-text/20 bg-card p-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="adm-k">SHADOWFAX DETAILS</span>
        <button type="button" className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-bold text-brown underline" onClick={fetchNow} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>
      {error && (
        <span role="alert" className="block font-semibold text-[#8E2B1F]">
          {error}
        </span>
      )}
      {!t && !error && <span className="text-muted">Loading from Shadowfax…</span>}
      {t && (
        <div className="flex flex-col gap-1">
          {row('Shadowfax order ID', t.shadowfaxId ?? '—')}
          {row('AWB', t.awb)}
          {row('Order no. (ours)', t.clientOrderId ?? '—')}
          {row('Status', t.status ?? t.statusId ?? '—')}
          {t.orderDate && row('Booked on', t.orderDate)}
          {t.promisedDelivery && row('Promised delivery', fmtDate(t.promisedDelivery))}
          {(t.riderName || t.riderContact) &&
            row(
              'Rider',
              <>
                {t.riderName}
                {t.riderContact && (
                  <>
                    {t.riderName ? ' · ' : ''}
                    <a href={`tel:${t.riderContact}`} className="text-brown">
                      {t.riderContact}
                    </a>
                  </>
                )}
              </>,
            )}
          {row(
            'Tracking page',
            <a href={t.trackUrl} target="_blank" rel="noopener noreferrer" className="text-brown">
              Open ↗
            </a>,
          )}
          <div className="adm-k mt-2">HISTORY</div>
          {t.history.length === 0 ? (
            <span className="text-muted">No scans yet — the rider hasn’t picked the box up.</span>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
              {[...t.history].reverse().map((e, i) => (
                <li key={i} className="border-l-2 border-gold/40 pl-2">
                  <strong className="text-ink">{e.status ?? e.statusId}</strong>
                  {e.location && ` · ${e.location}`}
                  {e.at && <span className="block text-muted">{fmtDate(e.at)}</span>}
                  {e.remarks && <span className="block text-muted">{e.remarks}</span>}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  )
}

/** Shadowfax makes the label only until the rider has picked the box up. */
const labelReady = (o: Row) => shippable(o) && o.courier === 'Shadowfax' && !!o.tracking_no && (o.fulfilment_status === 'new' || o.fulfilment_status === 'packed')

/**
 * The courier's shipping label, shown in a new tab ready to print. The tab opens on the click, so pop-up
 * blockers allow it. Browsers that can't show a PDF (most phones) get the file as a download instead.
 */
async function openShippingLabel(orderId: string, orderNo: string) {
  const tab = navigator.pdfViewerEnabled ? window.open('', '_blank') : null
  if (tab) {
    tab.document.title = `Label ${orderNo}`
    tab.document.body.textContent = 'Opening the label…'
    tab.document.body.style.cssText = 'font:600 16px sans-serif;padding:32px'
  }
  try {
    const pdf = await (await adminFetch(`/api/admin/orders/${orderId}/label`, { method: 'POST' })).blob()
    const url = URL.createObjectURL(pdf)
    if (tab) tab.location.replace(url)
    else {
      const a = document.createElement('a')
      a.href = url
      a.download = `label-${orderNo}.pdf`
      a.click()
    }
    window.setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000)
  } catch (err) {
    tab?.close()
    throw err
  }
}

// ── Order detail panel ───────────────────────────────────────────────────────
function OrderPanel({ id, whatsapp, onClose, onChanged, onError, notify }: { id: string; whatsapp: boolean; onClose: () => void; onChanged: (m: string) => void; onError: (m: string) => void; notify: (m: string) => void }) {
  const [d, setD] = useState<Detail | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [courier, setCourier] = useState('')
  const [tracking, setTracking] = useState('')
  const [trackingUrl, setTrackingUrl] = useState('')
  const closeRef = useRef<HTMLButtonElement>(null)
  const ids = { courier: useId(), tracking: useId(), trackingUrl: useId() }

  const reload = useCallback(async () => {
    try {
      setD(await adminJson<Detail>(`/api/admin/orders/${encodeURIComponent(id)}`))
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not load order')
      onClose()
    }
  }, [id, onClose, onError])

  useEffect(() => {
    const t = window.setTimeout(reload, 0)
    return () => clearTimeout(t)
  }, [reload])

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const act = async (label: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(label)
    try {
      await fn()
      onChanged(done)
      await reload()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Action failed')
    } finally {
      setBusy(null)
    }
  }

  const advance = (to: 'packed' | 'shipped' | 'delivered', e?: FormEvent) => {
    e?.preventDefault()
    if (!d) return
    act(
      to,
      () => adminFetch(`/api/admin/orders/${d.order.id}/status`, { method: 'POST', body: JSON.stringify({ to, courier, tracking, trackingUrl: trackingUrl.trim() }) }),
      `${d.order.order_no} marked ${to} — customer emailed`,
    )
  }

  const download = async () => {
    if (!d) return
    setBusy('pdf')
    try {
      // Signed URL (5 min) served as an attachment → downloads without leaving the dashboard.
      const { url } = await adminJson<{ url: string }>(`/api/admin/orders/${d.order.id}/invoice`)
      const a = document.createElement('a')
      a.href = url
      a.rel = 'noopener'
      a.click()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Download failed')
    } finally {
      setBusy(null)
    }
  }

  const openLabel = async () => {
    if (!d) return
    setBusy('label')
    try {
      await openShippingLabel(d.order.id, d.order.order_no)
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not open the label')
    } finally {
      setBusy(null)
    }
  }

  const o = d?.order
  const st = o ? statusOf(o) : null
  // The latest courier-booking step; a failure shows until a booking succeeds.
  const lastShip = d?.events.find((e) => e.type === 'shadowfax_booked' || e.type === 'shadowfax_book_failed')
  const shipError = o?.fulfilment_status === 'new' && lastShip?.type === 'shadowfax_book_failed' ? String(lastShip.detail.message ?? '') : null
  /** Booked through this site (the label comes from Shadowfax's API), not a tracking number typed in by hand. */
  const sfxBooked = !!d?.events.some((e) => e.type === 'shadowfax_booked')
  const canBook = !!d?.shadowfaxEnv && !!o && shippable(o) && !o.tracking_no && (o.fulfilment_status === 'new' || o.fulfilment_status === 'packed')
  const canLabel = sfxBooked && !!o?.tracking_no && o.fulfilment_status !== 'delivered'
  const addr = o ? [o.line1, o.line2, o.landmark ? `Near ${o.landmark}` : '', `${o.city}, ${o.state} ${o.pincode}`].filter(Boolean).join(', ') : ''
  const closed = o
    ? o.payment_status === 'failed'
      ? 'Payment failed — nothing to fulfil. The customer can retry from their saved cart.'
      : o.payment_status === 'abandoned'
        ? 'Abandoned — no payment was received within 30 minutes. No emails are sent.'
        : o.payment_status === 'created'
          ? 'Awaiting payment.'
          : o.payment_status === 'refunded'
            ? 'Refunded via Razorpay.'
            : o.payment_status === 'partially_refunded'
              ? 'Partly refunded via Razorpay.'
              : o.fulfilment_status === 'delivered'
                ? 'Delivered — order complete.'
                : null
    : null

  return (
    <>
      <button type="button" tabIndex={-1} aria-label="Close order details" onClick={onClose} className="fixed inset-0 z-[55] cursor-pointer border-0 bg-[rgba(43,20,11,.35)] p-0 xl:hidden" />
      <aside
        aria-label="Order details"
        className="adm-slide fixed inset-y-0 right-0 z-[60] flex w-[min(400px,100%)] flex-col gap-[18px] overflow-y-auto border-l border-gold-text/18 bg-[#FBF5EC] px-6 py-[26px] xl:sticky xl:top-0 xl:z-auto xl:h-svh xl:w-[380px] xl:flex-none"
      >
        <div className="flex items-start justify-between gap-2.5">
          <div>
            <div className="adm-k">ORDER</div>
            <h2 className="mt-1 text-[22px] font-extrabold">{o?.order_no ?? '…'}</h2>
            {o && <div className="mt-0.5 text-[12.5px] font-medium text-muted">{fmtDate(o.created_at)}</div>}
          </div>
          <div className="flex items-center gap-2">
            {o && st && (shippable(o) ? <Pill style={st.style}>{st.label}</Pill> : <Pill style={PAY[o.payment_status].style}>{PAY[o.payment_status].label}</Pill>)}
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Close order details" className="flex size-9 cursor-pointer items-center justify-center rounded-full border-0 bg-[#EADCC8]">
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4A2416" strokeWidth="2.4" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>

        {!d || !o ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : (
          <>
            <div className="adm-card flex flex-col gap-2.5">
              <div className="adm-k">CUSTOMER’S ORDER PAGE</div>
              <TrackButtons token={o.public_token} orderNo={o.order_no} notify={notify} />
              <p className="m-0 text-[11.5px] font-medium text-muted">Opens exactly what the customer sees: status, tracking and invoice. Share the link on WhatsApp or email.</p>
            </div>
            {o.needs_review && (
              <div role="alert" className="rounded-[14px] border border-[#E2A93B] bg-[#FFF4DA] p-3.5 text-[13px] font-semibold leading-[1.5] text-[#6B4A06]">
                {o.review_reason?.startsWith('courier:')
                  ? `Delivery problem — the courier reported “${o.review_reason.slice(9).trim()}”. Check the shipment in Shadowfax 360 (NDR / RTO) and contact the customer.`
                  : `Needs review — ${REVIEW_REASONS[o.review_reason ?? ''] ?? 'payment details did not match.'} The order was not marked paid. Check it in the Razorpay dashboard.`}
              </div>
            )}
            {o.credit_note_required && (
              <div className="rounded-[14px] border border-[#E2A93B] bg-[#FFF4DA] p-3.5 text-[13px] font-bold text-[#6B4A06]">Refunded: credit note required (ask the CA).</div>
            )}
            {o.post_payment_error && (
              <div className="rounded-[14px] bg-[#F6D9D4] p-3.5 text-[13px] font-semibold text-[#8E2B1F]">A post-payment step failed and will be retried automatically: {o.post_payment_error}</div>
            )}

            <div className="adm-card text-[13.5px] font-medium leading-[1.65] text-body">
              <div className="adm-k mb-1.5">CUSTOMER (GUEST)</div>
              <strong className="text-ink">{o.name}</strong>
              <br />
              {o.email}
              <br />
              +91 {o.mobile}
              {o.gstin && (
                <>
                  <br />
                  <span className="font-bold text-ink">GSTIN:</span> {o.gstin}
                  <br />
                  {o.business_name}
                </>
              )}
              <div className="mt-2.5 flex gap-2 text-[12.5px] font-bold">
                <a href={`https://wa.me/91${o.mobile}`} target="_blank" rel="noopener noreferrer" className="text-veg">
                  WhatsApp
                </a>
                <span aria-hidden="true">·</span>
                <a href={`mailto:${o.email}`} className="text-brown">
                  Email
                </a>
                <span aria-hidden="true">·</span>
                <a href={`tel:+91${o.mobile}`} className="text-brown">
                  Call
                </a>
              </div>
              <div className="adm-k mb-1 mt-3">SHIP TO</div>
              {addr}
            </div>

            <div className="adm-card text-[13.5px] font-medium text-body">
              <div className="adm-k mb-2">PAYMENT</div>
              <div className="flex justify-between gap-3">
                <span>Protein Powder — Choc × {o.qty}</span>
                <strong className="text-ink">{formatPaise(o.total_paise)}</strong>
              </div>
              {o.coupon_code && (
                <div className="mt-1.5 flex justify-between gap-3 text-veg">
                  <span>Coupon {o.coupon_code}</span>
                  <span>− {formatPaise(o.coupon_discount_paise)}</span>
                </div>
              )}
              {o.cod_fee_paise > 0 && (
                <div className="mt-1.5 flex justify-between gap-3">
                  <span>COD charge</span>
                  <span>{formatPaise(o.cod_fee_paise)}</span>
                </div>
              )}
              {o.payment_method === 'cod' ? (
                <div className={`mt-1.5 rounded-[10px] px-2.5 py-1.5 font-bold ${o.payment_status === 'cod' ? 'bg-[#FBE7B8] text-[#6B4A06]' : 'bg-[#DCEFD8] text-[#2F6B2E]'}`}>
                  {o.payment_status === 'cod' ? `Cash on delivery: courier collects ${formatPaise(o.total_paise)}` : 'Cash on delivery: collected'}
                </div>
              ) : (
                <div className="mt-1.5 flex justify-between gap-3">
                  <span>Razorpay</span>
                  <span className="truncate">{o.razorpay_payment_id && o.payment_status !== 'failed' && o.payment_status !== 'abandoned' ? `${o.razorpay_payment_id}${o.payment_method ? ` · ${o.payment_method}` : ''}` : 'not captured'}</span>
                </div>
              )}
              <div className="mt-1.5 flex justify-between gap-3">
                <span>Invoice</span>
                <span>{d.invoice ? `${d.invoice.invoice_no}${d.invoice.is_draft ? ' (draft)' : ''}` : '—'}</span>
              </div>
              {d.refunds.map((r) => (
                <div key={r.refund_id} className="mt-1.5 flex justify-between gap-3 text-[#8E2B1F]">
                  <span>Refund ({r.status})</span>
                  <span>− {formatPaise(r.amount_paise)}</span>
                </div>
              ))}
              {d.invoice && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="adm-btn adm-btn-soft !px-3.5 !py-2.5" onClick={download} disabled={busy === 'pdf'}>
                    {busy === 'pdf' ? 'Preparing…' : 'Download PDF'}
                  </button>
                  <button
                    type="button"
                    className="adm-btn adm-btn-outline !px-3.5 !py-2.5"
                    disabled={busy === 'resend'}
                    onClick={() => act('resend', () => adminFetch(`/api/admin/orders/${o.id}/resend`, { method: 'POST' }), `Invoice re-sent to ${o.email}`)}
                  >
                    {busy === 'resend' ? 'Sending…' : 'Resend email'}
                  </button>
                </div>
              )}
            </div>

            <div className="adm-card">
              <div className="adm-k mb-2.5">FULFILMENT</div>
              {shippable(o) && (d.shadowfaxEnv || o.tracking_no) && (
                <div className="mb-3 rounded-[12px] bg-[#F3EADC] p-3 text-[12.5px] font-medium leading-[1.55] text-body">
                  <strong className="text-ink">{o.courier || 'Shadowfax'}</strong>
                  {d.shadowfaxEnv === 'staging' && (sfxBooked || !o.tracking_no) && <span className="font-bold text-[#8E2B1F]"> · test server (nothing is picked up)</span>}
                  {o.tracking_no ? (
                    <>
                      {' '}· AWB <strong className="text-ink">{o.tracking_no}</strong>
                      {o.courier_status && (
                        <>
                          <br />
                          Latest: <strong className="text-ink">{o.courier_status.toLowerCase()}</strong>
                          {o.courier_status_at && ` · ${fmtDate(o.courier_status_at)}`}
                          {o.courier_etd && o.fulfilment_status !== 'delivered' && ` · expected ${fmtDate(o.courier_etd)}`}
                        </>
                      )}
                    </>
                  ) : (
                    <> · not booked yet</>
                  )}
                  {shipError && (
                    <span role="alert" className="mt-2 block font-semibold text-[#8E2B1F]">
                      Courier not booked: {shipError}
                    </span>
                  )}
                  {(canBook || canLabel) && (
                    <span className="mt-2.5 flex flex-wrap gap-2">
                      {canBook && (
                        <button
                          type="button"
                          className="adm-btn adm-btn-outline !px-3.5 !py-2.5"
                          disabled={!!busy}
                          onClick={() => act('ship', () => adminFetch(`/api/admin/orders/${o.id}/ship`, { method: 'POST' }), `${o.order_no}: booked with Shadowfax`)}
                        >
                          {busy === 'ship' ? 'Booking…' : 'Book courier & pickup'}
                        </button>
                      )}
                      {canLabel && (
                        <button type="button" className="adm-btn adm-btn-outline !px-3.5 !py-2.5" disabled={!!busy} onClick={openLabel}>
                          {busy === 'label' ? 'Opening…' : 'Print label'}
                        </button>
                      )}
                    </span>
                  )}
                  {o.courier === 'Shadowfax' && o.tracking_no && (
                    <ShadowfaxDetails
                      key={o.tracking_no}
                      orderId={o.id}
                      onSynced={(result) => {
                        if (result === 'advanced') onChanged(`${o.order_no} updated from Shadowfax`)
                        if (result === 'advanced' || result === 'updated') reload()
                      }}
                    />
                  )}
                  {d.shadowfaxEnv === 'production' && o.is_test && !o.tracking_no ? (
                    <span className="mt-2 block font-semibold text-[#6B4A06]">
                      Test order: not booked automatically on the live Shadowfax account. “Book courier & pickup” books a real pickup from the warehouse (charged to the Shadowfax wallet); cancel it in Shadowfax 360 if it was only a test.
                    </span>
                  ) : (
                    d.shadowfaxEnv && (
                      <span className="mt-2 block text-muted">
                        Booked with Shadowfax automatically after payment. Print the label and stick it on the box; the Shadowfax rider collects it from the warehouse. The status here updates by itself.
                      </span>
                    )
                  )}
                </div>
              )}
              {shippable(o) && o.fulfilment_status === 'new' && (
                <button type="button" className="adm-btn adm-btn-primary w-full" disabled={!!busy} onClick={() => advance('packed')}>
                  {busy === 'packed' ? 'Saving…' : 'Mark as packed'}
                </button>
              )}
              {shippable(o) && o.fulfilment_status === 'packed' && (
                <form onSubmit={(e) => advance('shipped', e)} className="flex flex-col gap-2.5">
                  <div>
                    <label htmlFor={ids.courier} className="mb-1.5 block text-[12.5px] font-bold">
                      Courier
                    </label>
                    <input id={ids.courier} required className="adm-inp" placeholder="e.g. Shadowfax" value={courier} onChange={(e) => setCourier(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor={ids.tracking} className="mb-1.5 block text-[12.5px] font-bold">
                      Tracking number
                    </label>
                    <input id={ids.tracking} required className="adm-inp" placeholder="AWB / tracking number" value={tracking} onChange={(e) => setTracking(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor={ids.trackingUrl} className="mb-1.5 block text-[12.5px] font-bold">
                      Tracking link <span className="font-medium text-muted">(optional)</span>
                    </label>
                    <input
                      id={ids.trackingUrl}
                      type="url"
                      inputMode="url"
                      className="adm-inp"
                      placeholder="https://… (from the courier)"
                      value={trackingUrl}
                      onChange={(e) => setTrackingUrl(e.target.value)}
                    />
                    <p className="m-0 mt-1 text-[11.5px] font-medium text-muted">The customer gets a “Track your parcel” button on their order page and in the email.</p>
                  </div>
                  <button type="submit" className="adm-btn adm-btn-primary w-full" disabled={!!busy || !courier.trim() || !tracking.trim()}>
                    {busy === 'shipped' ? 'Saving…' : 'Mark as shipped & notify'}
                  </button>
                </form>
              )}
              {shippable(o) && o.fulfilment_status === 'shipped' && (
                <>
                  <p className="mb-2.5 mt-0 text-[13px] font-medium text-body">
                    {o.courier} · {o.tracking_no}
                    {o.tracking_url && (
                      <>
                        {' · '}
                        <a href={o.tracking_url} target="_blank" rel="noopener noreferrer" className="font-bold text-brown">
                          courier page ↗
                        </a>
                      </>
                    )}
                  </p>
                  <button type="button" className="adm-btn w-full bg-veg text-white" disabled={!!busy} onClick={() => advance('delivered')}>
                    {busy === 'delivered' ? 'Saving…' : o.payment_status === 'cod' ? 'Mark as delivered (cash collected)' : 'Mark as delivered'}
                  </button>
                </>
              )}
              {closed && <p className="m-0 text-[13px] font-semibold text-body">{closed}</p>}
              <p className="mb-0 mt-2.5 text-[11.5px] font-medium text-muted">
                The customer gets an email{whatsapp ? ' and WhatsApp' : ' (and WhatsApp, once enabled)'} at every status change.
              </p>
            </div>

            <details className="adm-card">
              <summary className="adm-k cursor-pointer">ACTIVITY ({d.events.length})</summary>
              <ol className="m-0 mt-3 flex list-none flex-col gap-2 p-0 text-[12.5px] text-body">
                {d.events.map((e, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span>
                      {eventLabel(e)}
                      {(e.type === 'email_sent' || e.type === 'whatsapp_sent') && typeof e.detail.kind === 'string' ? ` (${e.detail.kind.replace(/_/g, ' ')})` : ''}
                      {e.actor ? ` · ${e.actor}` : ''}
                    </span>
                    <span className="whitespace-nowrap text-muted">{fmtDate(e.created_at)}</span>
                  </li>
                ))}
              </ol>
            </details>
          </>
        )}
      </aside>
    </>
  )
}
