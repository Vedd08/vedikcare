import { useEffect, useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { supabase, supabaseConfigured } from '../../admin/client'
import { Logo } from '../../components/ui/Logo'
import './admin.css'

/** The invite / password-reset links land here with #…&type=invite|recovery in the URL. */
const linkType = typeof window !== 'undefined' ? new URLSearchParams(window.location.hash.slice(1)).get('type') : null

/** /admin/login — email + password, or "set your password" from an invite / reset link. */
export default function AdminLogin() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'signin' | 'set-password' | 'forgot'>(linkType === 'invite' || linkType === 'recovery' ? 'set-password' : 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const ids = { email: useId(), password: useId() }

  // Already signed in → straight to the dashboard (unless we're setting a password).
  useEffect(() => {
    if (mode === 'set-password') return
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate('/admin', { replace: true })
    })
  }, [mode, navigate])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message)
        navigate('/admin', { replace: true })
      } else if (mode === 'set-password') {
        if (password.length < 10) throw new Error('Use at least 10 characters.')
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw new Error(error.message)
        history.replaceState(null, '', '/admin/login')
        navigate('/admin', { replace: true })
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/admin/login` })
        if (error) throw new Error(error.message)
        setNotice('If that email belongs to an admin, a reset link is on its way.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'signin' ? 'Admin sign-in' : mode === 'set-password' ? 'Set your password' : 'Reset your password'

  return (
    <div className="admin flex min-h-svh items-center justify-center bg-cream px-5 py-10 text-ink">
      <title>{`${title} · VedikCare`}</title>
      <meta name="robots" content="noindex" />
      <main className="w-full max-w-[420px] rounded-[24px] border border-gold/28 bg-card p-8 shadow-[0_20px_50px_rgba(74,36,22,.1)]">
        <Logo markClass="h-10" wordClass="h-[22px]" />
        <h1 className="mt-6 font-display text-[30px] font-extrabold leading-tight">{title}</h1>
        <p className="mt-1.5 text-sm font-medium text-muted">
          {mode === 'set-password' ? 'Choose a password for your admin account.' : 'Orders dashboard for VedikCare staff.'}
        </p>
        {!supabaseConfigured && (
          <p role="alert" className="mt-4 rounded-xl bg-[#F6D9D4] px-3.5 py-2.5 text-[13px] font-semibold text-[#8E2B1F]">
            Sign-in isn’t connected yet: this build has no Supabase URL and anon key. Add them in Vercel (Settings → Environment
            Variables, Production) and redeploy.
          </p>
        )}
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
          {mode !== 'set-password' && (
            <div>
              <label htmlFor={ids.email} className="co-lbl">
                Email
              </label>
              <input id={ids.email} type="email" autoComplete="username" required className="adm-inp" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          )}
          {mode !== 'forgot' && (
            <div>
              <label htmlFor={ids.password} className="co-lbl">
                {mode === 'set-password' ? 'New password' : 'Password'}
              </label>
              <input
                id={ids.password}
                type="password"
                autoComplete={mode === 'set-password' ? 'new-password' : 'current-password'}
                required
                minLength={mode === 'set-password' ? 10 : undefined}
                className="adm-inp"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          {error && (
            <p role="alert" className="m-0 text-[13px] font-semibold text-[#A3392B]">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="m-0 text-[13px] font-semibold text-veg">
              {notice}
            </p>
          )}
          <button type="submit" disabled={busy} className="adm-btn adm-btn-primary h-12 w-full disabled:opacity-60">
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'set-password' ? 'Save password' : 'Send reset link'}
          </button>
        </form>
        {mode !== 'set-password' && (
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'forgot' : 'signin')
              setError('')
              setNotice('')
            }}
            className="mt-4 cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-brown underline"
          >
            {mode === 'signin' ? 'Forgot password?' : '← Back to sign-in'}
          </button>
        )}
      </main>
    </div>
  )
}
