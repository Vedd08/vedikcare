import { useState, type FormEvent } from 'react'
import { site } from '../../content/site'
import { CART_REMINDER_CONSENT } from '../../shared/cart-reminder'
import { MOBILE_RE, normalizeMobile } from '../../shared/checkout'

const KEY = 'vedikcare-cart-reminder'
type Saved = { token: string; last4: string }

const load = (): Saved | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
  } catch {
    return null
  }
}
const store = (v: Saved | null) => {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v))
    else localStorage.removeItem(KEY)
  } catch {
    /* private mode: the reminder still works, only "Don't remind me" is lost on reload */
  }
}

/** "Not ready yet?" in the cart drawer: one WhatsApp reminder about this cart (server/cart-reminders.ts). */
export default function CartReminder({ qty }: { qty: number }) {
  const [saved, setSaved] = useState<Saved | null>(load)
  const [mobile, setMobile] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const m = normalizeMobile(mobile)
    if (!MOBILE_RE.test(m)) return setError('Enter a 10-digit mobile number starting with 6–9.')
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/cart/remind', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mobile: m, qty, consent: true }) })
      const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string }
      if (!res.ok || !data.token) throw new Error(data.error ?? 'We couldn’t save your cart. Please try again.')
      const v = { token: data.token, last4: m.slice(-4) }
      store(v)
      setSaved(v)
      setMobile('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We couldn’t save your cart. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const undo = async () => {
    const token = saved?.token
    store(null)
    setSaved(null)
    if (token) await fetch('/api/cart/remind', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) }).catch(() => {})
  }

  if (saved) {
    return (
      <div role="status" className="mt-3.5 flex items-start gap-2.5 rounded-2xl border border-gold-text/20 bg-[#FBF5EC] px-4 py-3.5 text-[13px] font-medium leading-[1.5] text-body">
        <WaIcon />
        <p className="m-0">
          Cart saved. We’ll send one reminder on WhatsApp to the number ending {saved.last4}.{' '}
          <button type="button" onClick={undo} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-muted underline hover:text-ink">
            Don’t remind me
          </button>
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3.5 rounded-2xl border border-gold-text/20 bg-[#FBF5EC] px-4 py-3.5">
      <div className="flex items-center gap-2.5">
        <WaIcon />
        <h3 className="m-0 text-[14px] font-bold text-ink">Not ready to order yet?</h3>
      </div>
      <p className="mt-1.5 text-[12.5px] font-medium leading-[1.5] text-body">We’ll save your cart and send you one reminder on WhatsApp.</p>
      <div className="mt-2.5 flex gap-2">
        <label htmlFor="cart-wa" className="sr-only">
          WhatsApp number
        </label>
        <div className="flex h-11 min-w-0 flex-1 items-center rounded-full border-[1.5px] border-brown/30 bg-white focus-within:border-brown">
          <span aria-hidden="true" className="pl-3.5 pr-1 text-[14px] font-semibold text-muted">
            +91
          </span>
          <input
            id="cart-wa"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="WhatsApp number"
            value={mobile}
            onChange={(e) => setMobile(normalizeMobile(e.target.value).slice(0, 10))}
            aria-invalid={!!error || undefined}
            aria-describedby={error ? 'cart-wa-error cart-wa-consent' : 'cart-wa-consent'}
            className="h-full min-w-0 flex-1 rounded-r-full border-0 bg-transparent pr-3 text-[14px] font-semibold text-ink outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="h-11 flex-none cursor-pointer rounded-full border-0 bg-brown px-4 text-[13.5px] font-extrabold text-[#FFF3DA] hover:bg-cocoa-deep disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Remind me'}
        </button>
      </div>
      {error && (
        <p id="cart-wa-error" role="alert" className="mt-2 text-[12.5px] font-semibold text-[#A3392B]">
          {error}
        </p>
      )}
      <p id="cart-wa-consent" className="mt-2 text-[11.5px] font-medium leading-[1.5] text-muted">
        By tapping Remind me: {CART_REMINDER_CONSENT}{' '}
        <a href={site.policies.privacy} target="_blank" rel="noopener" className="text-muted underline hover:text-ink">
          Privacy notice
        </a>
      </p>
    </form>
  )
}

const WaIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2F6B2E" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="flex-none">
    <path d="M4 20l1.5-4A8 8 0 1 1 8 18.5zM9 9c0 3 3 6 6 6l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z" />
  </svg>
)
