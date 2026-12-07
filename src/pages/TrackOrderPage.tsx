import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { PageHeader } from '../components/layout/PageHeader'
import { site } from '../content/site'
import './checkout.css'
import './order.css'

/**
 * /track — a customer finds their order with the order number + the email or mobile used at
 * checkout, then lands on their order page (/order/:token). Linked from the footer and page header.
 */
export default function TrackOrderPage() {
  const navigate = useNavigate()
  const [orderNo, setOrderNo] = useState('')
  const [contact, setContact] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const ids = { order: useId(), contact: useId(), err: useId() }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!orderNo.trim() || !contact.trim()) {
      setError('Enter your order number and the email or mobile you used.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/order/lookup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ orderNo, contact }) })
      const body = (await res.json().catch(() => ({}))) as { token?: string; error?: string }
      if (res.ok && body.token) navigate(`/order/${body.token}`)
      else setError(body.error ?? 'Something went wrong. Please try again.')
    } catch {
      setError('We couldn’t reach the server. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="order-page min-h-svh text-ink">
      <title>{`Track your order · ${site.brand.name}`}</title>
      <meta name="robots" content="noindex" />
      <PageHeader />
      <main className="mx-auto flex max-w-[1200px] flex-col items-center px-[5%] pb-24 pt-[60px]">
        <p className="order-k order-rise">TRACK YOUR ORDER</p>
        <h1 className="order-rise mt-2.5 text-center font-display text-[clamp(34px,4vw,52px)] font-extrabold leading-[1.06]" style={{ animationDelay: '.08s' }}>
          Where’s my box?
        </h1>
        <p className="order-rise mt-3 max-w-[520px] text-center text-[16px] font-medium leading-[1.6] text-body" style={{ animationDelay: '.16s' }}>
          Enter the order number from your confirmation email and the email or mobile number you used at checkout.
        </p>

        <form onSubmit={submit} noValidate className="order-card order-rise mt-9 flex w-full max-w-[460px] flex-col gap-4" style={{ animationDelay: '.24s' }} aria-describedby={error ? ids.err : undefined}>
          <div>
            <label htmlFor={ids.order} className="co-lbl">
              Order number
            </label>
            <input id={ids.order} className="co-inp" value={orderNo} onChange={(e) => setOrderNo(e.target.value)} placeholder="VC-000321" autoComplete="off" autoCapitalize="characters" aria-invalid={!!error && !orderNo.trim()} />
          </div>
          <div>
            <label htmlFor={ids.contact} className="co-lbl">
              Email or mobile number
            </label>
            <input id={ids.contact} className="co-inp" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="you@example.com or 98XXXXXXXX" autoComplete="email" inputMode="email" aria-invalid={!!error && !contact.trim()} />
          </div>
          {error && (
            <p id={ids.err} role="alert" className="m-0 rounded-[14px] bg-[#F6D9D4] px-4 py-3 text-[13.5px] font-semibold text-[#8E2B1F]">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="cursor-pointer rounded-full border-0 bg-brown px-6 py-4 text-[15px] font-extrabold text-btn-text hover:bg-cocoa-deep disabled:cursor-wait disabled:opacity-70">
            {busy ? 'Finding your order…' : 'Track order'}
          </button>
          <p className="m-0 text-center text-[12.5px] font-medium text-muted">Every update email also has a “View your order” button.</p>
        </form>
      </main>
    </div>
  )
}
