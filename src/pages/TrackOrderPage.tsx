import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { LoginForm } from '../components/account/LoginForm'
import { MyOrders } from '../components/account/MyOrders'
import { PageHeader } from '../components/layout/PageHeader'
import { site } from '../content/site'
import { ORDER_REF_ERRORS, parseOrderRef } from '../shared/order-ref'
import { useAccount } from '../store/account'
import './checkout.css'
import './order.css'

type Field = 'orderNo' | 'contact'

/**
 * /track — signed in, a customer sees their orders and where each one is (MyOrders). Without
 * signing in they can still find one order with the order number (or the courier tracking number) + the
 * email or mobile used at checkout, then lands on their order page (/order/:token).
 * "Forgot your order number?" emails the links to the address used at checkout (/api/order/remind).
 * Linked from the footer and page header.
 */
export default function TrackOrderPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'mine' | 'find' | 'forgot'>('mine')
  const account = useAccount((s) => s.email)
  useEffect(() => void useAccount.getState().load(), [])
  const [orderNo, setOrderNo] = useState('')
  const [contact, setContact] = useState('')
  const [error, setError] = useState<{ text: string; field?: Field } | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const ids = { order: useId(), contact: useId(), err: useId() }

  const post = async <T,>(path: string, payload: unknown) => {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
    return { ok: res.ok, body: (await res.json().catch(() => ({}))) as T & { error?: string; field?: Field } }
  }

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch {
      setError({ text: 'We couldn’t reach the server. Check your connection and try again.' })
    } finally {
      setBusy(false)
    }
  }

  const find = (e: FormEvent) => {
    e.preventDefault()
    if (!orderNo.trim() || !contact.trim()) {
      setError({ text: 'Enter your order number and the email or mobile you used.', field: !orderNo.trim() ? 'orderNo' : 'contact' })
      return
    }
    const ref = parseOrderRef(orderNo)
    if (ref.kind === 'mobile' || ref.kind === 'invalid') {
      setError({ text: ORDER_REF_ERRORS[ref.kind], field: 'orderNo' })
      return
    }
    void run(async () => {
      const { ok, body } = await post<{ token?: string }>('/api/order/lookup', { orderNo, contact })
      if (ok && body.token) navigate(`/order/${body.token}`)
      else setError({ text: body.error ?? 'Something went wrong. Please try again.', field: body.field })
    })
  }

  const remind = (e: FormEvent) => {
    e.preventDefault()
    if (!contact.trim()) {
      setError({ text: 'Enter the email or mobile number you used at checkout.', field: 'contact' })
      return
    }
    void run(async () => {
      const { ok, body } = await post<{ ok?: boolean }>('/api/order/remind', { contact })
      if (ok) setSent(true)
      else setError({ text: body.error ?? 'Something went wrong. Please try again.', field: body.field })
    })
  }

  const switchMode = (m: typeof mode) => {
    setMode(m)
    setError(null)
    setSent(false)
  }

  const contactInput = (
    <div>
      <label htmlFor={ids.contact} className="co-lbl">
        Email or mobile number
      </label>
      <input
        id={ids.contact}
        className="co-inp"
        value={contact}
        onChange={(e) => setContact(e.target.value)}
        placeholder="you@example.com or 98XXXXXXXX"
        autoComplete="email"
        inputMode="text"
        autoCapitalize="none"
        spellCheck={false}
        aria-invalid={error?.field === 'contact'}
      />
      <p className="m-0 mt-1.5 text-[12.5px] font-medium text-muted">The one you entered at checkout.</p>
    </div>
  )

  const errorBox = error && (
    <p id={ids.err} role="alert" className="m-0 rounded-[14px] bg-[#F6D9D4] px-4 py-3 text-[13.5px] font-semibold text-[#8E2B1F]">
      {error.text}
    </p>
  )

  const button = (label: string, busyLabel: string) => (
    <button type="submit" disabled={busy} className="cursor-pointer rounded-full border-0 bg-brown px-6 py-4 text-[15px] font-extrabold text-btn-text hover:bg-cocoa-deep disabled:cursor-wait disabled:opacity-70">
      {busy ? busyLabel : label}
    </button>
  )

  const linkBtn = 'cursor-pointer border-0 bg-transparent p-0 text-[13.5px] font-bold text-brown underline hover:text-cocoa-deep'

  return (
    <div className="order-page min-h-svh overflow-x-clip text-ink">
      <title>{`Track your order · ${site.brand.name}`}</title>
      <meta name="robots" content="noindex" />
      <PageHeader />
      <main className="mx-auto flex max-w-[1200px] flex-col items-center px-[5%] pb-24 pt-10 sm:pt-[60px]">
        <p className="order-k order-rise">TRACK YOUR ORDER</p>
        <h1 className="order-rise mt-2.5 text-center font-display text-[clamp(34px,4vw,52px)] font-extrabold leading-[1.06]" style={{ animationDelay: '.08s' }}>
          Where’s my box?
        </h1>
        <p className="order-rise mt-3 max-w-[520px] text-center text-[16px] font-medium leading-[1.6] text-body" style={{ animationDelay: '.16s' }}>
          {mode === 'mine'
            ? account
              ? 'Here is where your orders are right now.'
              : 'Sign in with the email you used at checkout to see your orders. No order number needed.'
            : mode === 'find'
            ? 'Enter your order number (it starts with VC-) and the email or mobile number you used at checkout.'
            : 'Enter the email or mobile number you used at checkout. We’ll email your order numbers and links to the email address on your order.'}
        </p>

        {mode === 'mine' ? (
          account ? (
            <MyOrders />
          ) : (
            account === null && (
              <div className="order-card mt-9 w-full max-w-[460px]">
                <LoginForm />
                <p className="m-0 mt-5 border-t border-gold/25 pt-4 text-center text-[13.5px] font-medium text-muted">
                  Have an order number?{' '}
                  <button type="button" className={linkBtn} onClick={() => switchMode('find')}>
                    Track without signing in
                  </button>
                </p>
              </div>
            )
          )
        ) : mode === 'find' ? (
          <form onSubmit={find} noValidate className="order-card order-rise mt-9 flex w-full max-w-[460px] flex-col gap-4" style={{ animationDelay: '.24s' }} aria-describedby={error ? ids.err : undefined}>
            <div>
              <label htmlFor={ids.order} className="co-lbl">
                Order number
              </label>
              <input
                id={ids.order}
                className="co-inp"
                value={orderNo}
                onChange={(e) => setOrderNo(e.target.value)}
                placeholder="VC-000123"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-invalid={error?.field === 'orderNo'}
              />
              <p className="m-0 mt-1.5 text-[12.5px] font-medium text-muted">On your order page and in the order email. The courier tracking number (SF…) works too.</p>
            </div>
            {contactInput}
            {errorBox}
            {button('Track order', 'Finding your order…')}
            <p className="m-0 text-center text-[13.5px] font-medium text-muted">
              No order number?{' '}
              <button type="button" className={linkBtn} onClick={() => switchMode('forgot')}>
                Email it to me
              </button>
              {' · '}
              <button type="button" className={linkBtn} onClick={() => switchMode('mine')}>
                Sign in instead
              </button>
            </p>
          </form>
        ) : (
          <form onSubmit={remind} noValidate className="order-card order-rise mt-9 flex w-full max-w-[460px] flex-col gap-4" aria-describedby={error ? ids.err : undefined}>
            {sent ? (
              <div role="status" className="rounded-[14px] bg-[#E3EFD9] px-4 py-3.5 text-[14px] font-semibold leading-[1.55] text-[#2F5A1E]">
                If we have an order for <strong>{contact.trim()}</strong>, we’ve emailed its order number and link to the email address used at checkout. It can take a minute — check
                Spam and Promotions too.
              </div>
            ) : (
              <>
                {contactInput}
                {errorBox}
                {button('Email my order number', 'Sending…')}
              </>
            )}
            <p className="m-0 text-center text-[13.5px] font-medium text-muted">
              <button type="button" className={linkBtn} onClick={() => switchMode('find')}>
                ← I have my order number
              </button>
              {' · '}
              <Link to={site.policies.contact} className="font-bold text-brown underline hover:text-cocoa-deep">
                Contact us
              </Link>
            </p>
          </form>
        )}
      </main>
    </div>
  )
}
