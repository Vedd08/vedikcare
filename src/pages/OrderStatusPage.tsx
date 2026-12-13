import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { PageHeader } from '../components/layout/PageHeader'
import { assets, DISCOUNT_PERCENT, formatPaise, SACHETS_PER_BOX, site } from '../content/site'
import { INVOICE_NAME, WHATSAPP_ENABLED } from '../lib/features'
import type { OrderStatusView } from '../shared/order-status'
import './order.css'

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ok'; order: OrderStatusView }

const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : ''
/** Courier estimate: "Thu, 11 Dec". Courier update time: "9 Dec, 14:20". */
const etdFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
const whenFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
const firstName = (name: string) => name.trim().split(/\s+/)[0]
const d = (s: number) => ({ animationDelay: `${s}s` }) as CSSProperties
/** Razorpay payment.method → label. */
const METHOD: Record<string, string> = { upi: 'UPI', card: 'Card', netbanking: 'Netbanking', wallet: 'Wallet', emi: 'EMI', paylater: 'Pay Later' }

/** Customer order page (OrderConfirmed.dc.html) at /order/:token — linked from checkout and every email. */
export default function OrderStatusPage() {
  const { token = '' } = useParams()
  const [load, setLoad] = useState<Load>({ state: 'loading' })

  useEffect(() => {
    const ctrl = new AbortController()
    fetch(`/api/order/${encodeURIComponent(token)}`, { signal: ctrl.signal })
      .then(async (r) => {
        const data = (await r.json().catch(() => ({}))) as OrderStatusView & { error?: string }
        setLoad(r.ok ? { state: 'ok', order: data } : { state: 'error', message: data.error ?? 'We couldn’t load this order.' })
      })
      .catch((err: unknown) => {
        if ((err as Error).name !== 'AbortError') setLoad({ state: 'error', message: 'You seem to be offline. Check your connection and refresh.' })
      })
    return () => ctrl.abort()
  }, [token])

  return (
    <div className="order-page min-h-svh text-ink">
      <title>{load.state === 'ok' ? `Order ${load.order.orderNo} · VedikCare` : 'Your order · VedikCare'}</title>
      <meta name="robots" content="noindex" />
      <PageHeader />
      <main className="mx-auto max-w-[1200px] px-[5%] pb-20 pt-[54px]">
        {load.state === 'loading' && <p className="py-20 text-center text-base font-semibold text-muted">Loading your order…</p>}
        {load.state === 'error' && <OrderError message={load.message} />}
        {load.state === 'ok' && <OrderView order={load.order} token={token} />}
      </main>
    </div>
  )
}

function OrderView({ order: o, token }: { order: OrderStatusView; token: string }) {
  // Confirmed orders: paid online, or cash on delivery (confirmed, pay the courier).
  const paid = o.paymentStatus === 'paid' || o.paymentStatus === 'cod' || o.paymentStatus === 'refunded' || o.paymentStatus === 'partially_refunded'
  return (
    <>
      {o.test && (
        <p className="mx-auto mb-6 w-fit rounded-full bg-[#FBEDEA] px-4 py-1.5 text-xs font-extrabold tracking-[.12em] text-[#8A2A16]">TEST ORDER · NO REAL MONEY</p>
      )}
      {paid ? <PaidHero order={o} token={token} /> : <UnpaidHero order={o} />}

      <div className="order-rise mt-12 flex flex-wrap gap-6" style={d(paid ? 1.3 : 0.3)}>
        {paid && (
          <section className="order-card flex-[1_1_520px]" aria-labelledby="next-h">
            <h2 id="next-h" className="m-0 font-display text-2xl font-extrabold">
              {o.fulfilmentStatus === 'delivered' ? 'Delivered' : 'What happens next'}
            </h2>
            <Timeline order={o} />
          </section>
        )}
        <Summary order={o} />
      </div>

      {paid && (
        <section
          aria-labelledby="wait-h"
          className="order-rise mt-6 flex flex-wrap items-center gap-6 rounded-[24px] bg-brown px-[30px] py-7 text-[#F3E3C8]"
          style={d(1.4)}
        >
          <div className="flex-[1_1_320px]">
            <p className="order-k m-0 !text-[#E9C46A]">WHILE YOU WAIT</p>
            <h2 id="wait-h" className="mt-2 font-display text-[26px] font-extrabold text-[#FFF3DA]">
              Pour. Shake. <em className="text-[#E3B07A]">Enjoy.</em>
            </h2>
            <p className="mt-1.5 text-sm font-medium leading-[1.6] text-[#E3CDAA]">
              Empty 1 sachet into 200 ml water or milk, shake well, and your thick &amp; creamy shake is ready.
            </p>
          </div>
          <Link to="/#how-to-use" className="rounded-full bg-[#F3E3C8] px-6 py-[15px] text-[15px] font-extrabold text-[#3A1B0E] no-underline hover:bg-[#FFF3DA]">
            See how to use →
          </Link>
        </section>
      )}
    </>
  )
}

function PaidHero({ order: o, token }: { order: OrderStatusView; token: string }) {
  const refunded = o.paymentStatus === 'refunded'
  const cod = o.paymentStatus === 'cod'
  const status = refunded
    ? 'REFUNDED'
    : o.paymentStatus === 'partially_refunded'
      ? 'PARTLY REFUNDED'
      : o.fulfilmentStatus === 'new'
        ? cod
          ? 'CASH ON DELIVERY'
          : 'PAID'
        : o.fulfilmentStatus.toUpperCase()
  const headline =
    o.fulfilmentStatus === 'delivered' ? 'Delivered. Enjoy your first shake.' : o.fulfilmentStatus === 'shipped' ? 'Your shake is on its way.' : 'Your order is confirmed.'
  return (
    <div className="flex flex-col items-center text-center">
      <SuccessMark />
      <p className="order-k order-rise mt-[22px]" style={d(0.9)}>
        ORDER #{o.orderNo} · {status}
      </p>
      <h1 className="order-rise mt-2.5 font-display text-[clamp(36px,4vw,56px)] font-extrabold leading-[1.05]" style={d(1)}>
        Thank you, {firstName(o.name)}! <em className="font-bold text-[#6B3218]">{refunded ? 'Your refund has been processed.' : headline}</em>
      </h1>
      <p className="order-rise mt-3.5 max-w-[620px] text-[17px] font-medium leading-[1.6] text-body" style={d(1.1)}>
        We’ve emailed your {INVOICE_NAME} to <strong className="text-ink">{o.email}</strong>
        {refunded || o.fulfilmentStatus === 'delivered' ? (
          ''
        ) : o.fulfilmentStatus === 'shipped' ? (
          o.trackingUrl ? (
            ' — follow your parcel with the courier link below'
          ) : (
            ' — your tracking number is below'
          )
        ) : WHATSAPP_ENABLED ? (
          <>
            {' '}
            and will send delivery updates on WhatsApp to <strong className="text-ink">{o.mobile}</strong>
          </>
        ) : (
          ' and will email you when your box ships'
        )}
        .
      </p>
      {cod && (
        <p className="order-rise mt-4 rounded-full bg-[#FBE7B8] px-5 py-2.5 text-[15px] font-bold text-[#6B4A06]" style={d(1.15)}>
          Cash on delivery: please keep {formatPaise(o.totalPaise)} ready for the courier.
        </p>
      )}
      <OrderNumberBox orderNo={o.orderNo} style={d(1.18)} />
      <div className="order-rise mt-6 flex flex-wrap justify-center gap-3" style={d(1.2)}>
        {o.invoice?.ready && (
          <a
            href={`/api/order/${token}/invoice`}
            className="inline-flex items-center gap-2 rounded-full bg-brown px-6 py-[15px] text-[15px] font-extrabold text-[#FFF3DA] no-underline hover:bg-cocoa-deep"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFF3DA" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
            </svg>
            Download invoice (PDF)
          </a>
        )}
        <Link to="/" className="rounded-full border-2 border-brown px-6 py-[13px] text-[15px] font-extrabold text-brown no-underline hover:bg-brown hover:text-[#FFF3DA]">
          Continue to homepage
        </Link>
      </div>
    </div>
  )
}

/** Not paid (yet): created / failed / abandoned. */
function UnpaidHero({ order: o }: { order: OrderStatusView }) {
  const failed = o.paymentStatus === 'failed'
  return (
    <div className="order-rise flex flex-col items-center text-center" style={d(0)}>
      <p className="order-k">ORDER #{o.orderNo} · {failed ? 'PAYMENT FAILED' : 'AWAITING PAYMENT'}</p>
      <h1 className="mt-2.5 font-display text-[clamp(32px,3.6vw,48px)] font-extrabold leading-[1.08]">
        {failed ? 'Your payment didn’t go through.' : 'This order hasn’t been paid.'}
      </h1>
      <p className="mt-3.5 max-w-[600px] text-[17px] font-medium leading-[1.6] text-body">
        No money was taken for this order. If your account was debited, the amount is refunded automatically by your bank. You can place the order again
        from the shop.
      </p>
      <Link to="/#shop" className="mt-6 rounded-full bg-brown px-7 py-4 text-[15px] font-extrabold text-[#FFF3DA] no-underline hover:bg-cocoa-deep">
        Go to the shop
      </Link>
    </div>
  )
}

/** Green ring + tick draw, then a burst of 12 dots (the design's success mark). */
function SuccessMark() {
  return (
    <div aria-hidden="true" className="relative size-[110px]">
      <svg width="110" height="110" viewBox="0 0 110 110">
        <circle cx="55" cy="55" r="48" fill="#2F6B2E" opacity=".1" />
        <circle className="order-ring" cx="55" cy="55" r="48" fill="none" stroke="#2F6B2E" strokeWidth="4" strokeLinecap="round" />
        <path className="order-tick" d="M34 57 L49 71 L77 41" fill="none" stroke="#2F6B2E" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        const r = 70 + (i % 3) * 16
        const style = {
          background: ['#C9962B', '#2F6B2E', '#9C5A2E'][i % 3],
          '--tx': `${(Math.cos(a) * r).toFixed(0)}px`,
          '--ty': `${(Math.sin(a) * r).toFixed(0)}px`,
        } as CSSProperties
        return <span key={i} className="order-dot" style={style} />
      })}
    </div>
  )
}

function Timeline({ order: o }: { order: OrderStatusView }) {
  const rank = { new: 0, packed: 1, shipped: 2, delivered: 3 }[o.fulfilmentStatus]
  const steps: { title: string; text: ReactNode; at: string | null }[] = [
    {
      title: 'Order confirmed',
      text:
        o.paymentMethod === 'cod'
          ? `Cash on delivery: you pay the courier when your box arrives. Your ${INVOICE_NAME} is in your inbox.`
          : `Payment verified and your ${INVOICE_NAME} is on its way to your inbox.`,
      at: o.paidAt ?? o.createdAt,
    },
    { title: 'Packed with care', text: `Your box of ${SACHETS_PER_BOX} sealed sachets is packed at our facility.`, at: o.packedAt },
    {
      title: 'Shipped',
      text:
        o.courier && o.trackingNo ? (
          <>
            {o.courier} · tracking <strong className="text-ink">{o.trackingNo}</strong>
            {o.trackingUrl && (
              <a
                href={o.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 flex w-fit items-center gap-1.5 rounded-full bg-brown px-4 py-2 text-[13px] font-extrabold text-[#FFF3DA] no-underline hover:bg-cocoa-deep"
              >
                Track your parcel on {o.courier}
                <span aria-hidden="true">↗</span>
                <span className="sr-only">(opens the courier’s website)</span>
              </a>
            )}
            {o.trackingUrl && (
              <span className="mt-1.5 block text-[12.5px] text-muted">
                {o.courier} may ask for an OTP to show full details: it’s sent by SMS to the mobile number on this order (+91 {o.mobile}). The latest status is also shown here.
              </span>
            )}
          </>
        ) : (
          `You’ll get the tracking details by email${WHATSAPP_ENABLED ? ' and WhatsApp' : ''}.`
        ),
      at: o.shippedAt,
    },
    { title: 'Delivered', text: 'Tear, pour, shake — enjoy your first serve.', at: o.deliveredAt },
  ]
  // The courier's latest update, under the step the parcel is at (packed / shipped).
  const live = rank === 1 || rank === 2 ? steps[rank] : null
  if (live && (o.courierStatus || o.courierEtd)) {
    live.text = (
      <>
        {live.text}
        <span className="mt-2 block rounded-[12px] bg-sand/60 px-3 py-2 text-[13px]">
          {o.courierStatus && (
            <>
              Latest: <strong className="text-ink">{o.courierStatus}</strong>
              {o.courierStatusAt && <span className="text-muted"> · {whenFmt.format(new Date(o.courierStatusAt))}</span>}
            </>
          )}
          {o.courierStatus && o.courierEtd && <br />}
          {o.courierEtd && <>Expected by <strong className="text-ink">{etdFmt.format(new Date(o.courierEtd))}</strong></>}
        </span>
      </>
    )
  }
  return (
    <ol className="m-0 mt-[22px] grid list-none p-0">
      {steps.map((s, i) => {
        const done = i <= rank
        const last = i === steps.length - 1
        return (
          <li key={s.title} className="relative flex gap-4 pb-[22px]" aria-current={i === rank ? 'step' : undefined}>
            <span aria-hidden="true" className="relative flex flex-col items-center">
              <span
                className={`flex size-[30px] items-center justify-center rounded-full text-[13px] font-extrabold ${
                  done ? 'bg-veg text-white' : 'border-[1.5px] border-brown/30 bg-card text-muted'
                }`}
              >
                {done ? '✓' : i + 1}
              </span>
              {!last && <span className={`mt-1 w-0.5 flex-1 ${i < rank ? 'bg-veg' : 'bg-gold-text/25'}`} />}
            </span>
            <span>
              <span className="block text-base font-bold">
                {s.title}
                <span className="sr-only">{done ? ' (done)' : ' (to come)'}</span>
                {done && s.at && <span className="ml-2 text-[12.5px] font-semibold text-muted">{date(s.at)}</span>}
              </span>
              <span className="mt-[3px] block text-sm font-medium leading-[1.55] text-body">{s.text}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Summary({ order: o }: { order: OrderStatusView }) {
  const paid = o.paymentStatus !== 'created' && o.paymentStatus !== 'failed' && o.paymentStatus !== 'abandoned'
  const mrp = o.subtotalPaise + o.discountPaise
  return (
    <section className="order-card flex-[1_1_380px]" aria-labelledby="sum-h">
      <h2 id="sum-h" className="m-0 mb-4 font-display text-2xl font-extrabold">
        Order summary
      </h2>
      <div className="flex items-center gap-3.5 border-b border-gold-text/18 pb-4">
        <div className="flex h-[78px] w-[66px] flex-none items-center justify-center rounded-[14px] bg-[#EFE3D2]">
          <img src={assets.sachetFront} alt="" width={620} height={908} className="h-auto w-[46px] -rotate-6" />
        </div>
        <div className="flex-1">
          <div className="text-sm font-bold leading-[1.35]">{site.product.fullName}</div>
          <div className="mt-[3px] text-[12.5px] font-medium text-muted">
            Box of {SACHETS_PER_BOX} sachets × {site.product.sachetGrams} g · Qty {o.qty}
          </div>
        </div>
      </div>
      <dl className="m-0 mt-4 grid grid-cols-[1fr_auto] gap-x-3 gap-y-[9px] text-sm font-medium text-body">
        <dt>MRP</dt>
        <dd className="m-0 text-right line-through decoration-[#A3392B]">{formatPaise(mrp, 'never')}</dd>
        <dt>Discount ({DISCOUNT_PERCENT}%)</dt>
        <dd className="m-0 text-right font-bold text-veg">− {formatPaise(o.discountPaise)}</dd>
        {o.couponDiscountPaise > 0 && (
          <>
            <dt>Coupon {o.couponCode}</dt>
            <dd className="m-0 text-right font-bold text-veg">− {formatPaise(o.couponDiscountPaise)}</dd>
          </>
        )}
        <dt>Shipping</dt>
        <dd className="m-0 text-right">{o.shippingPaise > 0 ? formatPaise(o.shippingPaise) : 'Free'}</dd>
        {o.codFeePaise > 0 && (
          <>
            <dt>Cash on delivery charge</dt>
            <dd className="m-0 text-right">{formatPaise(o.codFeePaise)}</dd>
          </>
        )}
        <div aria-hidden="true" className="col-span-2 mt-0.5 border-t border-gold-text/20" />
        <dt className="text-[17px] font-extrabold text-ink">{o.paymentStatus === 'cod' ? 'To pay on delivery' : paid ? 'Paid' : 'Total'}</dt>
        <dd className="m-0 text-right text-[19px] font-extrabold text-ink">{formatPaise(o.totalPaise)}</dd>
        {o.refundedPaise > 0 && (
          <>
            <dt>Refunded</dt>
            <dd className="m-0 text-right font-bold">− {formatPaise(o.refundedPaise)}</dd>
          </>
        )}
      </dl>
      <div className="mt-[18px] grid grid-cols-2 gap-4 text-[13px] font-medium leading-[1.6] text-body max-sm:grid-cols-1">
        <div>
          <span className="order-k mb-1 block">PAYMENT</span>
          {o.paymentMethod === 'cod' ? (o.paymentStatus === 'cod' ? 'Cash on delivery' : 'Cash on delivery · paid') : paid ? `${METHOD[o.paymentMethod ?? ''] ?? 'Online'} via Razorpay` : 'Not completed'}
          {o.invoice && (
            <>
              <br />
              <span className="text-muted">Invoice {o.invoice.number}</span>
            </>
          )}
        </div>
        <div>
          <span className="order-k mb-1 block">DELIVER TO</span>
          {o.name}
          <br />
          {o.address.join(', ')}
          {o.gstin && (
            <>
              <br />
              <span className="text-muted">
                {o.businessName} · GSTIN {o.gstin}
              </span>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

function OrderError({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <h1 className="m-0 font-display text-[clamp(30px,3vw,40px)] font-extrabold">{message}</h1>
      <p className="mt-3 max-w-[520px] text-base font-medium leading-[1.6] text-body">
        Check that you opened the full link from your order email. If it still doesn’t work,{' '}
        <Link to={site.policies.contact} className="text-brown underline">
          contact us
        </Link>{' '}
        with your order number.
      </p>
      <Link to="/" className="mt-6 rounded-full border-2 border-brown px-6 py-[13px] text-[15px] font-extrabold text-brown no-underline hover:bg-brown hover:text-[#FFF3DA]">
        Continue to homepage
      </Link>
    </div>
  )
}

/** The order number, big, with Copy: customers need it on /track (WhatsApp updates are off, emails can land in Spam). */
function OrderNumberBox({ orderNo, style }: { orderNo: string; style?: CSSProperties }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    void navigator.clipboard
      ?.writeText(orderNo)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      })
      .catch(() => {})
  }
  return (
    <div className="order-rise order-card mt-5 flex w-full max-w-[420px] flex-col items-center gap-1 !px-5 !py-4" style={style}>
      <span className="order-k">YOUR ORDER NUMBER</span>
      <span className="flex items-center gap-3">
        <strong className="select-all font-display text-[28px] font-extrabold tracking-[0.02em]">{orderNo}</strong>
        <button type="button" onClick={copy} className="cursor-pointer rounded-full border-2 border-brown bg-transparent px-3.5 py-1 text-[13px] font-extrabold text-brown hover:bg-brown hover:text-[#FFF3DA]">
          {copied ? 'Copied' : 'Copy'}
        </button>
      </span>
      <span className="text-[13px] font-medium text-muted">
        Save it (or screenshot this page) to{' '}
        <Link to="/track" className="font-bold text-brown underline">
          track your order
        </Link>{' '}
        any time.
      </span>
    </div>
  )
}
