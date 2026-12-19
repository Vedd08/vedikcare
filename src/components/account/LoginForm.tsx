import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { site } from '../../content/site'
import { useAccount } from '../../store/account'
import '../../pages/checkout.css'

const linkBtn = 'cursor-pointer border-0 bg-transparent p-0 text-[13.5px] font-bold text-brown underline hover:text-cocoa-deep disabled:opacity-60'

async function post(path: string, payload: unknown) {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
  const body = (await res.json().catch(() => ({}))) as { error?: string; email?: string; expired?: boolean }
  return { ok: res.ok, body }
}

/**
 * Sign in with a 6-digit code sent by email. Used in the sign-in window, at checkout and on /track.
 */
export function LoginForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const signedIn = useAccount((s) => s.signedIn)
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()

  useEffect(() => {
    if (autoFocus || step === 'code') input.current?.focus()
  }, [autoFocus, step])

  const run = async (work: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setError(null)
    setNote(null)
    try {
      await work()
    } catch {
      setError('We couldn’t reach the server. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const sendCode = (again: boolean) =>
    run(async () => {
      const r = await post('/api/account/code', { email })
      if (!r.ok) {
        setError(r.body.error ?? 'We couldn’t send the code. Please try again.')
        return
      }
      setCode('')
      setStep('code')
      if (again) setNote('We’ve sent a new code. Use the newest one.')
    })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (step === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) setError('Enter a valid email address.')
      else void sendCode(false)
      return
    }
    if (code.length !== 6) {
      setError('Enter the 6-digit code from the email.')
      return
    }
    void run(async () => {
      const r = await post('/api/account/verify', { code })
      if (r.ok && r.body.email) {
        signedIn(r.body.email)
        return
      }
      setCode('')
      setError(r.body.error ?? 'Something went wrong. Please try again.')
    })
  }

  return (
    <form onSubmit={submit} noValidate className="flex w-full flex-col gap-4 text-left">
      {step === 'email' ? (
        <div>
          <label htmlFor={id} className="co-lbl">
            Email
          </label>
          <input
            ref={input}
            id={id}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            className="co-inp"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-err` : undefined}
          />
          <p className="co-hint mt-1.5">We’ll email you a 6-digit code. No password needed.</p>
        </div>
      ) : (
        <div>
          <label htmlFor={id} className="co-lbl">
            6-digit code
          </label>
          <input
            ref={input}
            id={id}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            className="co-inp text-center !text-[22px] !font-extrabold tracking-[.3em]"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-err` : undefined}
          />
          <p className="co-hint mt-1.5">
            Sent to <strong className="text-ink">{email.trim()}</strong>. Check Spam and Promotions too.
          </p>
        </div>
      )}
      {error && (
        <p id={`${id}-err`} role="alert" className="m-0 rounded-[14px] bg-[#F6D9D4] px-4 py-3 text-[13.5px] font-semibold text-[#8E2B1F]">
          {error}
        </p>
      )}
      {note && (
        <p role="status" className="m-0 rounded-[14px] bg-[#E3EFD9] px-4 py-3 text-[13.5px] font-semibold text-[#2F5A1E]">
          {note}
        </p>
      )}
      <button type="submit" disabled={busy} className="cursor-pointer rounded-full border-0 bg-brown px-6 py-4 text-[15px] font-extrabold text-btn-text hover:bg-cocoa-deep disabled:cursor-wait disabled:opacity-70">
        {busy ? 'Please wait…' : step === 'email' ? 'Send code' : 'Sign in'}
      </button>
      {step === 'code' && (
        <p className="m-0 flex justify-center gap-5">
          <button type="button" className={linkBtn} disabled={busy} onClick={() => void sendCode(true)}>
            Send a new code
          </button>
          <button
            type="button"
            className={linkBtn}
            disabled={busy}
            onClick={() => {
              setStep('email')
              setError(null)
              setNote(null)
            }}
          >
            Change email
          </button>
        </p>
      )}
      <p className="co-hint m-0 text-center">
        We use your email to sign you in and show your orders. See our{' '}
        <Link to={site.policies.privacy} className="text-brown underline">
          Privacy notice
        </Link>
        .
      </p>
    </form>
  )
}
