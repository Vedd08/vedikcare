import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { adminJson } from '../../admin/client'
import { formatPaise } from '../../content/site'
import { GST_REGISTERED } from '../../lib/features'
import { DASHBOARD_RANGES, type DashboardData, type DashboardRange, type Kpi } from '../../shared/dashboard'
import { useAdmin } from './context'
import { AdminPage, TrackButtons } from './ui'

/*
 * Chart colours (validated with the dataviz palette checks against the card surface #FFFBF6):
 *   single series  #A8621F  — chroma ≥ 0.1, ≥ 3:1 on the card
 *   pipeline ramp  #D49A45 → #B0731F → #87501A → #5A3110 (ordinal: one hue, monotone,
 *                  light end ≥ 2:1). Labels inside: near-black on the two light steps, white on the dark.
 * Text never takes the series colour; it uses the admin's text inks.
 */
const SERIES = '#A8621F'
const RAMP = ['#D49A45', '#B0731F', '#87501A', '#5A3110'] as const
const RAMP_INK = ['#2B140B', '#2B140B', '#FFFFFF', '#FFFFFF'] as const
const GRID = '#EADFCC'
const AXIS = '#CDBB9F'
const UP = '#2F6B2E'
const DOWN = '#A3392B'

const PAY_LABEL: Record<string, string> = { paid: 'Paid', cod: 'Cash on delivery', created: 'Awaiting payment', failed: 'Failed', abandoned: 'Abandoned', refunded: 'Refunded', partially_refunded: 'Part refunded' }
const FUL_LABEL: Record<string, string> = { new: 'To pack', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered' }
const METHOD: Record<string, string> = { upi: 'UPI', card: 'Card', netbanking: 'Netbanking', wallet: 'Wallet', emi: 'EMI', paylater: 'Pay later', other: 'Other' }

const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const longDay = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const timeFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
const day = (iso: string) => dayFmt.format(new Date(`${iso}T00:00:00Z`))

/** ₹ in rupees, compact for axes: ₹0 · ₹800 · ₹2K · ₹1.5L */
function rupeesCompact(paise: number) {
  const r = paise / 100
  if (r >= 100_000) return `₹${+(r / 100_000).toFixed(1)}L`
  if (r >= 1_000) return `₹${+(r / 1_000).toFixed(1)}K`
  return `₹${Math.round(r)}`
}
const rupeesWhole = (paise: number) => formatPaise(paise, 'never')
const pct = (v: number) => `${(v * 100).toFixed(v > 0 && v < 0.1 ? 1 : 0)}%`

/** Clean axis maximum and 4 ticks. */
function niceTicks(max: number) {
  if (max <= 0) return { top: 4, ticks: [0, 1, 2, 3, 4] }
  const raw = max / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag
  return { top: step * 4, ticks: [0, 1, 2, 3, 4].map((i) => i * step) }
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

export default function AdminDashboard() {
  const { handleError, setToPack, notify } = useAdmin()
  const [days, setDays] = useState<DashboardRange>(30)
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const d = await adminJson<DashboardData>(`/api/admin/dashboard?days=${days}`)
      setData(d)
      setToPack(d.attention.toPack)
    } catch (err) {
      handleError(err, 'Could not load the dashboard')
    } finally {
      setLoading(false)
    }
  }, [days, handleError, setToPack])

  useEffect(() => {
    const t = window.setTimeout(load, 0)
    return () => clearTimeout(t)
  }, [load])

  useEffect(() => {
    const t = window.setInterval(() => document.visibilityState === 'visible' && load(), 60_000)
    return () => clearInterval(t)
  }, [load])

  const k = data?.kpis
  return (
    <AdminPage
      title="Dashboard"
      sub={data ? `${day(data.from)} – ${day(data.to)} · compared with the ${days} days before` : 'Sales, orders and promotions at a glance'}
      actions={
        <div role="group" aria-label="Date range" className="flex rounded-full border border-gold-text/25 bg-card p-1">
          {DASHBOARD_RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={days === r} onClick={() => setDays(r)} className={`adm-tab !px-4 !py-2 ${days === r ? '!bg-brown !text-[#FFF3DA]' : ''}`}>
              {r} days
            </button>
          ))}
        </div>
      }
    >
      <div className={`flex flex-col gap-5 transition-opacity ${loading && data ? 'opacity-60' : ''}`} aria-busy={loading}>
        <Attention data={data} />

        <section aria-label="Key figures" className="grid gap-3.5 lg:grid-cols-[minmax(260px,1.1fr)_2fr]">
          <div className="flex flex-col justify-between rounded-[22px] bg-cocoa-deep p-6 text-[#FFF3DA]">
            <div>
              <div className="adm-k !text-gold-light">NET REVENUE</div>
              <div className="mt-2 text-[48px] font-extrabold leading-none tracking-[-0.02em]">{k ? rupeesWhole(k.netRevenuePaise.value) : '…'}</div>
              <div className="mt-2 text-[13px] font-medium text-on-dark-muted">{GST_REGISTERED ? 'Incl. GST · after refunds' : 'After refunds'} · last {days} days</div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold">
              {k && <Delta kpi={k.netRevenuePaise} good="up" dark format={rupeesWhole} />}
              {data && (
                <span className="text-on-dark-muted">
                  Today: <strong className="text-[#FFF3DA]">{formatPaise(data.today.revenuePaise)}</strong> · {data.today.orders} {data.today.orders === 1 ? 'order' : 'orders'}
                  {data.today.codOrders > 0 && <> (+ {formatPaise(data.today.codToCollectPaise)} COD to collect)</>}
                </span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            <Tile label="Paid orders" kpi={k?.paidOrders} format={String} />
            <Tile label="Average order" kpi={k?.avgOrderPaise} format={rupeesWhole} />
            <Tile label="Boxes sold" kpi={k?.boxes} format={String} />
            <Tile label="Checkout conversion" kpi={k?.conversion} format={pct} hint="Paid ÷ checkouts started" />
            <Tile label="Customers" kpi={k?.customers} format={String} hint={data ? `${data.repeatCustomers} ordered before` : undefined} />
            <Tile label="Coupon discounts" kpi={k?.couponDiscountPaise} format={rupeesWhole} good="neutral" />
            <Tile label="Refunds" kpi={k?.refundsPaise} format={rupeesWhole} good="down" />
            <Tile label="Abandoned" value={data ? String(data.attention.abandonedInRange) : undefined} hint={data ? `${data.attention.failedInRange} payment failed` : undefined} />
          </div>
        </section>

        <Card title="Revenue by day" sub="Net of refunds, by the day the order was paid (IST). Hover or use ← → for each day.">
          {data ? <RevenueChart series={data.series} /> : <div className="h-[260px]" />}
        </Card>

        <div className="grid gap-3.5 xl:grid-cols-2">
          <Card title="Fulfilment pipeline" sub="Paid orders by where they are now">
            {data ? <Pipeline p={data.pipeline} /> : <div className="h-[110px]" />}
          </Card>
          <Card title="Payment methods" sub={`Paid orders, last ${days} days`}>
            {data && <Bars rows={data.methods.map((m) => ({ label: METHOD[m.method] ?? m.method, value: m.orders, text: String(m.orders) }))} empty="No paid orders yet." />}
          </Card>
          <Card title="Top states" sub={`Net revenue, last ${days} days`}>
            {data && <Bars rows={data.states.map((s) => ({ label: s.state, value: s.revenuePaise, text: rupeesWhole(s.revenuePaise), extra: `${s.orders} ${s.orders === 1 ? 'order' : 'orders'}` }))} empty="No paid orders yet." />}
          </Card>
          <Card
            title="Coupons used"
            sub={`Paid orders, last ${days} days`}
            action={
              <Link to="/admin/coupons" className="text-[12.5px] font-bold text-brown">
                Manage coupons →
              </Link>
            }
          >
            {data && <CouponTable rows={data.coupons} />}
          </Card>
        </div>

        <Card
          title="Recent orders"
          sub="Latest checkouts, paid or not"
          action={
            <Link to="/admin/orders" className="text-[12.5px] font-bold text-brown">
              All orders →
            </Link>
          }
        >
          {data && (
            <div className="relative -mx-4 overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    {['ORDER', 'DATE', 'CUSTOMER', 'AMOUNT', 'STATUS', ''].map((h, i) => (
                      <th key={i} scope="col" className={`adm-th ${h === 'AMOUNT' ? 'text-right' : h === 'STATUS' ? '!pl-6' : ''}`}>
                        {h || <span className="sr-only">Track</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.recent.map((o) => (
                    <tr key={o.id}>
                      <td className="adm-td">
                        <Link to={`/admin/orders?order=${o.id}`} className="font-extrabold text-brown">
                          {o.orderNo}
                        </Link>
                      </td>
                      <td className="adm-td text-muted">{timeFmt.format(new Date(o.createdAt))}</td>
                      <td className="adm-td">
                        <span className="font-bold">{o.name}</span> <span className="text-muted">· {o.city}</span>
                        {o.couponCode && <span className="adm-pill ml-1.5 bg-[#E3EFD9] text-veg">{o.couponCode}</span>}
                      </td>
                      <td className="adm-td text-right font-bold tabular-nums">{formatPaise(o.totalPaise)}</td>
                      <td className="adm-td !pl-6 text-muted">{o.paymentStatus === 'paid' || o.paymentStatus === 'cod' ? FUL_LABEL[o.fulfilmentStatus] : PAY_LABEL[o.paymentStatus]}</td>
                      <td className="adm-td text-right">
                        <TrackButtons token={o.token} orderNo={o.orderNo} notify={notify} compact />
                      </td>
                    </tr>
                  ))}
                  {!data.recent.length && (
                    <tr>
                      <td colSpan={6} className="adm-td py-8 text-center text-muted">
                        No orders yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </AdminPage>
  )
}

function Card({ title, sub, action, children }: { title: string; sub?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[22px] border border-gold/28 bg-card p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="m-0 text-[16px] font-extrabold">{title}</h2>
          {sub && <p className="m-0 mt-0.5 text-[12.5px] font-medium text-muted">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Signed change vs the previous period; colour = direction × whether up is good, always with an arrow. */
function Delta({ kpi, good = 'up', dark = false, format }: { kpi: Kpi; good?: 'up' | 'down' | 'neutral'; dark?: boolean; format: (n: number) => string }) {
  const diff = kpi.value - kpi.previous
  if (kpi.previous === 0 && kpi.value === 0) return <span className={dark ? 'text-on-dark-muted' : 'text-muted'}>No change</span>
  const rel = kpi.previous ? diff / kpi.previous : null
  const better = good === 'neutral' || diff === 0 ? null : (diff > 0) === (good === 'up')
  const color = better === null ? (dark ? '#D8BF98' : '#6E4B30') : better ? (dark ? '#9FD39A' : UP) : dark ? '#F2A497' : DOWN
  const arrow = diff > 0 ? '▲' : diff < 0 ? '▼' : '•'
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : ''
  const text = rel === null ? `${sign}${format(Math.abs(diff))}` : `${sign}${Math.abs(rel * 100).toFixed(Math.abs(rel) < 0.1 ? 1 : 0)}%`
  return (
    <span className="whitespace-nowrap" style={{ color }}>
      <span aria-hidden="true">{arrow}</span> {text}
      <span className={dark ? 'text-on-dark-muted' : 'text-muted'}> vs previous {format(kpi.previous)}</span>
    </span>
  )
}

function Tile({ label, kpi, value, format = String, good = 'up', hint }: { label: string; kpi?: Kpi; value?: string; format?: (n: number) => string; good?: 'up' | 'down' | 'neutral'; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col rounded-[18px] border border-gold/28 bg-card px-4 py-3.5">
      <div className="text-[12.5px] font-bold text-muted">{label}</div>
      <div className="mt-1 text-[24px] font-extrabold leading-tight">{kpi ? format(kpi.value) : (value ?? '…')}</div>
      <div className="mt-auto pt-1 text-[11.5px] font-semibold leading-snug">
        {kpi && <Delta kpi={kpi} good={good} format={format} />}
        {hint && <div className="font-medium text-muted">{hint}</div>}
      </div>
    </div>
  )
}

function Attention({ data }: { data: DashboardData | null }) {
  if (!data) return null
  const a = data.attention
  const items = [
    a.needsReview > 0 && { key: 'review', text: `${a.needsReview} ${a.needsReview === 1 ? 'order needs' : 'orders need'} review — payment didn’t match`, to: '/admin/orders', tone: 'serious' as const },
    a.toPack > 0 && { key: 'pack', text: `${a.toPack} paid ${a.toPack === 1 ? 'order' : 'orders'} to pack`, to: '/admin/orders', tone: 'warning' as const },
    a.inTransit > 0 && { key: 'transit', text: `${a.inTransit} in transit`, to: '/admin/orders', tone: 'info' as const },
  ].filter(Boolean) as { key: string; text: string; to: string; tone: 'serious' | 'warning' | 'info' }[]
  if (!items.length)
    return (
      <p role="status" className="m-0 flex items-center gap-2 rounded-[16px] border border-[#BFD8B8] bg-[#EEF6EA] px-4 py-3 text-[13.5px] font-semibold text-veg">
        <span aria-hidden="true">✓</span> All caught up — nothing to pack or review.
      </p>
    )
  const tone = {
    serious: 'border-[#E8A08F] bg-[#FCE9E4] text-[#8E2B1F]',
    warning: 'border-[#E2A93B] bg-[#FFF4DA] text-[#6B4A06]',
    info: 'border-gold/28 bg-card text-body',
  }
  const icon = { serious: '!', warning: '●', info: '→' }
  return (
    <div role="status" className="flex flex-wrap gap-2.5">
      {items.map((i) => (
        <Link key={i.key} to={i.to} className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-bold no-underline ${tone[i.tone]}`}>
          <span aria-hidden="true" className="font-extrabold">
            {icon[i.tone]}
          </span>
          {i.text}
        </Link>
      ))}
    </div>
  )
}

// ── Revenue column chart (one series, one axis; orders live in the tooltip & table) ──
function RevenueChart({ series }: { series: DashboardData['series'] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const H = 240
  const pad = { l: 52, r: 8, t: 12, b: 28 }
  const plotW = Math.max(0, width - pad.l - pad.r)
  const plotH = H - pad.t - pad.b
  const max = Math.max(0, ...series.map((s) => s.revenuePaise))
  const { top, ticks } = niceTicks(max)
  const band = series.length ? plotW / series.length : 0
  const barW = Math.max(2, Math.min(24, band - 2))
  const y = (v: number) => pad.t + plotH - (v / top) * plotH
  const labelEvery = Math.max(1, Math.ceil(series.length / Math.max(2, Math.floor(plotW / 64))))
  const total = series.reduce((n, s) => n + s.revenuePaise, 0)
  const best = series.reduce((b, s, i) => (s.revenuePaise > (series[b]?.revenuePaise ?? -1) ? i : b), 0)

  const onKey = (e: KeyboardEvent) => {
    if (!series.length) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      setActive((a) => Math.max(0, Math.min(series.length - 1, (a ?? (e.key === 'ArrowRight' ? -1 : series.length)) + (e.key === 'ArrowRight' ? 1 : -1))))
    } else if (e.key === 'Escape') setActive(null)
  }

  const a = active === null ? null : series[active]
  const tipLeft = active === null ? 0 : Math.min(Math.max(pad.l + band * active + band / 2, 110), width - 110)

  return (
    <div>
      <div ref={ref} className="relative">
        {width > 0 && (
          <svg
            width={width}
            height={H}
            role="img"
            aria-label={`Revenue by day: ${rupeesWhole(total)} over ${series.length} days. Best day ${series[best] ? `${day(series[best].date)}, ${rupeesWhole(series[best].revenuePaise)}` : '—'}. Use the arrow keys to read each day.`}
            tabIndex={0}
            onKeyDown={onKey}
            onBlur={() => setActive(null)}
            onPointerLeave={() => setActive(null)}
            className="block rounded-lg outline-offset-4"
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} strokeWidth={1} shapeRendering="crispEdges" />
                <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fontWeight={600} fill="#6E4B30" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {rupeesCompact(t)}
                </text>
              </g>
            ))}
            {series.map((s, i) => {
              const x = pad.l + band * i + (band - barW) / 2
              const h = Math.max(0, y(0) - y(s.revenuePaise))
              const r = Math.min(4, barW / 2, h)
              const yTop = y(0) - h
              return (
                <g key={s.date}>
                  {h > 0 && (
                    <path
                      d={`M${x},${y(0)} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + barW - r} Q${x + barW},${yTop} ${x + barW},${yTop + r} V${y(0)} Z`}
                      fill={SERIES}
                      opacity={active === null || active === i ? 1 : 0.45}
                    />
                  )}
                  {i % labelEvery === 0 && (
                    <text x={pad.l + band * i + band / 2} y={H - 8} textAnchor="middle" fontSize={11} fontWeight={600} fill="#6E4B30">
                      {day(s.date)}
                    </text>
                  )}
                  <rect x={pad.l + band * i} y={pad.t} width={band} height={plotH} fill="transparent" onPointerEnter={() => setActive(i)} onPointerMove={() => setActive(i)} />
                </g>
              )
            })}
            {a && active !== null && <line x1={pad.l + band * active + band / 2} x2={pad.l + band * active + band / 2} y1={pad.t} y2={y(0)} stroke={AXIS} strokeWidth={1} pointerEvents="none" />}
          </svg>
        )}
        {a && (
          <div role="status" className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-xl border border-gold/30 bg-white px-3 py-2 shadow-[0_8px_24px_rgba(43,20,11,.14)]" style={{ left: tipLeft }}>
            <div className="text-[15px] font-extrabold text-ink">{formatPaise(a.revenuePaise)}</div>
            <div className="text-[12px] font-semibold text-muted">
              {longDay.format(new Date(`${a.date}T00:00:00Z`))} · {a.orders} {a.orders === 1 ? 'order' : 'orders'}
            </div>
          </div>
        )}
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-[12.5px] font-bold text-brown">Show as table</summary>
        <div className="mt-2 max-h-[260px] overflow-y-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                <th scope="col" className="adm-th">
                  DAY
                </th>
                <th scope="col" className="adm-th text-right">
                  ORDERS
                </th>
                <th scope="col" className="adm-th text-right">
                  NET REVENUE
                </th>
              </tr>
            </thead>
            <tbody>
              {[...series].reverse().map((s) => (
                <tr key={s.date}>
                  <td className="adm-td">{longDay.format(new Date(`${s.date}T00:00:00Z`))}</td>
                  <td className="adm-td text-right tabular-nums">{s.orders}</td>
                  <td className="adm-td text-right tabular-nums">{formatPaise(s.revenuePaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

// ── Pipeline: tall segmented bar (one whole, four ordered stages) ──
function Pipeline({ p }: { p: DashboardData['pipeline'] }) {
  const stages = [
    { key: 'new', label: 'To pack', n: p.new },
    { key: 'packed', label: 'Packed', n: p.packed },
    { key: 'shipped', label: 'Shipped', n: p.shipped },
    { key: 'delivered', label: 'Delivered', n: p.delivered },
  ]
  const total = stages.reduce((n, s) => n + s.n, 0)
  if (!total) return <p className="m-0 text-[13px] text-muted">No paid orders yet.</p>
  return (
    <div>
      <div role="img" aria-label={`Paid orders: ${stages.map((s) => `${s.label} ${s.n}`).join(', ')}`} className="flex h-[28px] gap-[2px]">
        {stages.map((s, i) =>
          s.n > 0 ? (
            <div
              key={s.key}
              title={`${s.label}: ${s.n} (${Math.round((s.n / total) * 100)}%)`}
              className="flex min-w-0 items-center overflow-hidden rounded-[4px] px-2 text-[12px] font-extrabold"
              style={{ flexGrow: s.n, flexBasis: 0, background: RAMP[i], color: RAMP_INK[i] }}
            >
              {(s.n / total) * 100 >= 9 ? s.n : ''}
            </div>
          ) : null,
        )}
      </div>
      <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0 text-[12.5px] font-semibold text-body">
        {stages.map((s, i) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block size-2.5 rounded-[3px]" style={{ background: RAMP[i] }} />
            {s.label}
            <span className="font-bold text-ink tabular-nums">{s.n}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Horizontal bars, one series, value at the tip. */
function Bars({ rows, empty }: { rows: { label: string; value: number; text: string; extra?: string }[]; empty: string }) {
  if (!rows.length) return <p className="m-0 text-[13px] text-muted">{empty}</p>
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(84px,30%)_1fr] items-center gap-3" title={r.extra ? `${r.label}: ${r.text} · ${r.extra}` : `${r.label}: ${r.text}`}>
          <span className="truncate text-[13px] font-semibold text-body">{r.label}</span>
          <span className="flex min-w-0 items-center gap-2">
            <span className="h-[14px] rounded-r-[4px]" style={{ width: `calc(${(r.value / max) * 100}% - 64px)`, minWidth: 2, background: SERIES }} />
            <span className="whitespace-nowrap text-[12.5px] font-bold text-ink tabular-nums">{r.text}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function CouponTable({ rows }: { rows: DashboardData['coupons'] }) {
  if (!rows.length) return <p className="m-0 text-[13px] text-muted">No coupons used in this period.</p>
  return (
    <div className="relative -mx-4 overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th scope="col" className="adm-th">
              CODE
            </th>
            <th scope="col" className="adm-th text-right">
              ORDERS
            </th>
            <th scope="col" className="adm-th text-right">
              DISCOUNT GIVEN
            </th>
            <th scope="col" className="adm-th text-right">
              REVENUE
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.code}>
              <td className="adm-td font-extrabold tracking-[.04em]">{c.code}</td>
              <td className="adm-td text-right tabular-nums">{c.orders}</td>
              <td className="adm-td text-right tabular-nums">{rupeesWhole(c.discountPaise)}</td>
              <td className="adm-td text-right tabular-nums">{rupeesWhole(c.revenuePaise)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
