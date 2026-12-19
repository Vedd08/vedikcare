import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { formatPaise } from '../../content/site'
import type { MyOrder } from '../../shared/order-status'
import { useAccount } from '../../store/account'

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ok'; orders: MyOrder[] }

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
const etd = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })

const STEPS = ['Ordered', 'Packed', 'Shipped', 'Delivered'] as const
const RANK = { new: 0, packed: 1, shipped: 2, delivered: 3 } as const
const PAYMENT: Record<MyOrder['paymentStatus'], string> = { paid: 'Paid', cod: 'Cash on delivery', refunded: 'Refunded', partially_refunded: 'Partly refunded' }

/** One plain sentence: where is it now? */
function now(o: MyOrder): string {
  if (o.problem) return 'The courier reported a problem with this delivery. Please contact us and we’ll help.'
  if (o.paymentStatus === 'refunded') return 'This order was refunded.'
  if (o.fulfilmentStatus === 'delivered') return o.deliveredAt ? `Delivered on ${day(o.deliveredAt)}.` : 'Delivered.'
  if (o.fulfilmentStatus === 'shipped') return `${o.courierStatus ?? 'On its way'}.`
  if (o.fulfilmentStatus === 'packed') return 'Packed. Waiting for the courier to collect it.'
  return 'Order received. We’re getting it ready.'
}

function OrderCard({ o }: { o: MyOrder }) {
  const rank = RANK[o.fulfilmentStatus]
  const stopped = o.paymentStatus === 'refunded' || o.problem
  return (
    <li className="order-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="m-0 text-[17px] font-extrabold">{o.orderNo}</h2>
        <span className="text-[13px] font-semibold text-muted">{day(o.createdAt)}</span>
      </div>
      <p className="m-0 mt-1 text-[14px] font-medium text-body">
        {o.qty} {o.qty === 1 ? 'box' : 'boxes'} · {formatPaise(o.totalPaise)} · {PAYMENT[o.paymentStatus]}
      </p>
      {!stopped && (
        <ol className="m-0 mt-5 grid list-none grid-cols-4 p-0" aria-label="Order progress">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === rank ? 'step' : undefined} className="relative flex flex-col items-center gap-2 text-center">
              {i > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-[13px] h-[3px] w-full ${i <= rank ? 'bg-veg' : 'bg-brown/15'}`} />}
              <span
                aria-hidden="true"
                className={`relative flex size-7 items-center justify-center rounded-full text-[13px] font-extrabold ${i <= rank ? 'bg-veg text-white' : 'border-2 border-brown/20 bg-card text-transparent'}`}
              >
                ✓
              </span>
              <span className={`text-[12px] sm:text-[13px] ${i <= rank ? 'font-extrabold text-ink' : 'font-semibold text-muted'}`}>
                {s}
                <span className="sr-only">{i <= rank ? ' (done)' : ' (not yet)'}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className={`m-0 mt-4 text-[14.5px] font-bold ${o.problem ? 'text-[#8E2B1F]' : 'text-ink'}`}>
        {now(o)}
        {o.courierEtd && !stopped && <span className="block text-[13.5px] font-semibold text-veg">Expected by {etd(o.courierEtd)}</span>}
      </p>
      <Link to={`/order/${o.token}`} className="mt-4 inline-flex min-h-11 items-center rounded-full border-2 border-brown px-5 text-sm font-extrabold text-brown no-underline hover:bg-brown hover:text-btn-text">
        Order details and invoice
      </Link>
    </li>
  )
}

/** The signed-in customer's orders and where each one is. No order number or AWB needed. */
export function MyOrders() {
  const email = useAccount((s) => s.email)
  const signOut = useAccount((s) => s.signOut)
  const [load, setLoad] = useState<Load>({ state: 'loading' })

  const refresh = useCallback(
    () =>
      fetch('/api/account/orders')
        .then(async (r) => {
          if (r.status === 401) {
            useAccount.setState({ email: null })
            return
          }
          const body = (await r.json().catch(() => ({}))) as { orders?: MyOrder[]; error?: string }
          setLoad(r.ok && body.orders ? { state: 'ok', orders: body.orders } : { state: 'error', message: body.error ?? 'We couldn’t load your orders. Please try again.' })
        })
        .catch(() => setLoad({ state: 'error', message: 'We couldn’t reach the server. Check your connection and try again.' })),
    [],
  )

  // On arrival, and again when the customer comes back to this tab.
  useEffect(() => {
    void refresh()
    const onShow = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [refresh])

  return (
    <section aria-label="Your orders" className="mt-9 w-full max-w-[620px]">
      <p className="m-0 mb-4 flex flex-wrap items-center justify-between gap-2 text-[13.5px] font-medium text-body">
        <span className="min-w-0 break-words">
          Signed in as <strong className="text-ink">{email}</strong>
        </span>
        <button type="button" onClick={() => void signOut().catch(() => {})} className="cursor-pointer border-0 bg-transparent p-0 font-bold text-brown underline">
          Sign out
        </button>
      </p>
      {load.state === 'loading' && (
        <p role="status" className="order-card m-0 text-center font-semibold text-muted">
          Loading your orders…
        </p>
      )}
      {load.state === 'error' && (
        <div role="alert" className="order-card text-center">
          <p className="m-0 font-semibold text-[#8E2B1F]">{load.message}</p>
          <button type="button" onClick={() => void refresh()} className="mt-3 cursor-pointer border-0 bg-transparent p-0 font-bold text-brown underline">
            Try again
          </button>
        </div>
      )}
      {load.state === 'ok' && load.orders.length === 0 && (
        <div className="order-card text-center">
          <p className="m-0 text-[15px] font-semibold">No orders with this email yet.</p>
          <p className="m-0 mt-2 text-[14px] font-medium text-body">Ordered with another email? Sign out and sign in with that one.</p>
          <Link to="/shop" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-brown px-6 text-sm font-extrabold text-btn-text no-underline">
            Go to the shop
          </Link>
        </div>
      )}
      {load.state === 'ok' && load.orders.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {load.orders.map((o) => (
            <OrderCard key={o.orderNo} o={o} />
          ))}
        </ul>
      )}
    </section>
  )
}
