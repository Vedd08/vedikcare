import { useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { ApiError, supabase } from '../../admin/client'
import { assets } from '../../content/site'
import type { AdminCtx, EmailService } from './context'
import './admin.css'

/**
 * Admin layout: session guard, sidebar, test-mode strip and toast, around the admin pages
 * (/admin dashboard, /admin/orders, /admin/coupons, /admin/offers).
 */
export default function AdminShell() {
  const navigate = useNavigate()
  const [email, setEmail] = useState<string | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  const [toPack, setToPack] = useState(0)
  const [whatsapp, setWhatsapp] = useState(false)
  const [emailService, setEmailService] = useState<EmailService | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) navigate('/admin/login', { replace: true })
      else setEmail(data.session.user.email ?? '')
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') navigate('/admin/login', { replace: true })
    })
    return () => sub.subscription.unsubscribe()
  }, [navigate])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(t)
  }, [toast])

  const handleError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof ApiError && err.status === 401) navigate('/admin/login', { replace: true })
      else if (err instanceof ApiError && err.status === 403) setAuthError(err.message)
      else setToast(err instanceof Error ? err.message : fallback)
    },
    [navigate],
  )

  const ctx = useMemo<AdminCtx | null>(() => (email === null ? null : { email, notify: setToast, handleError, setToPack, setWhatsapp, setEmailService }), [email, handleError])

  if (authError)
    return (
      <div className="admin flex min-h-svh items-center justify-center bg-cream p-6 text-ink">
        <div className="max-w-[440px] rounded-[22px] border border-gold/28 bg-card p-8 text-center">
          <h1 className="font-display text-[26px] font-extrabold">Not an admin account</h1>
          <p className="mt-2 text-sm text-body">
            {authError}. Ask the store owner to add {email || 'your email'} to the admin list.
          </p>
          <button type="button" className="adm-btn adm-btn-primary mt-5" onClick={() => supabase.auth.signOut()}>
            Sign out
          </button>
        </div>
      </div>
    )

  // Nothing of the admin is drawn until there is a session (the server checks every request anyway).
  if (!ctx)
    return (
      <div className="admin min-h-svh bg-cream text-ink">
        <meta name="robots" content="noindex" />
        <p className="p-8 text-sm text-muted">Loading…</p>
      </div>
    )

  return (
    <div className="admin flex min-h-svh flex-col bg-cream text-ink lg:flex-row">
      <meta name="robots" content="noindex" />
      <Sidebar toPack={toPack} email={email} whatsapp={whatsapp} emailService={emailService} />
      <div className="flex min-w-0 flex-1 flex-col"><Outlet context={ctx} /></div>
      <div aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-[80] -translate-x-1/2">
        {toast && <div className="rounded-full bg-cocoa-deep px-5 py-3 text-sm font-bold text-[#FFF3DA] shadow-[0_12px_30px_rgba(0,0,0,.25)]">{toast}</div>}
      </div>
    </div>
  )
}

const NavIcon = ({ d }: { d: string }) => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

const NAV = [
  { to: '/admin', end: true, label: 'Dashboard', d: 'M4 13h6V4H4zM14 20h6v-9h-6zM14 4v4h6V4zM4 20h6v-3H4z' },
  { to: '/admin/orders', end: false, label: 'Orders', d: 'M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0' },
  { to: '/admin/coupons', end: false, label: 'Coupons', d: 'M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 0 0-6V6H3zM14 6v12' },
  { to: '/admin/offers', end: false, label: 'Offers & festive', d: 'M12 3l2.6 5.6L20 9.5l-4 4.1.9 5.9L12 16.8 7.1 19.5l.9-5.9-4-4.1 5.4-.9z' },
]

function Sidebar({ toPack, email, whatsapp, emailService }: { toPack: number; email: string | null; whatsapp: boolean; emailService: EmailService | null }) {
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1 bg-cocoa-deep px-4 py-4 lg:sticky lg:top-0 lg:h-svh lg:w-[236px] lg:flex-none lg:py-6">
      <div className="flex items-center justify-between gap-3 px-1.5 lg:pb-[22px]">
        <span className="flex items-center gap-2">
          <img src={assets.logoMark} alt="" width={326} height={220} className="h-[34px] w-auto" />
          <img src={assets.wordmarkCream} alt="VedikCare" width={559} height={110} className="h-[19px] w-auto" />
        </span>
        <button type="button" onClick={() => supabase.auth.signOut()} className="adm-btn !px-3.5 !py-2 bg-[rgba(255,243,218,.1)] text-[#F3E3C8] lg:hidden">
          Sign out
        </button>
      </div>
      <div className="flex gap-1 overflow-x-auto max-lg:mt-2 lg:flex-col">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `adm-nav shrink-0 no-underline ${isActive ? 'bg-[rgba(201,150,43,.18)] text-[#FFF3DA]' : 'hover:bg-[rgba(255,243,218,.06)]'}`}>
            <NavIcon d={n.d} />
            {n.label}
            {n.label === 'Orders' && toPack > 0 && (
              <span className="ml-auto rounded-full bg-gold px-2 py-px text-[11px] font-extrabold text-cocoa-deep" aria-label={`${toPack} new orders to pack`}>
                {toPack}
              </span>
            )}
          </NavLink>
        ))}
        <a href="/" target="_blank" rel="noopener" className="adm-nav shrink-0 no-underline hover:bg-[rgba(255,243,218,.06)]">
          <NavIcon d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />
          View website
        </a>
      </div>
      <div className="mt-auto hidden rounded-[14px] bg-[rgba(255,243,218,.06)] p-3.5 text-xs font-medium leading-[1.6] text-[#D8BF98] lg:block">
        New-order alerts
        <br />
        <strong className="text-[#F3E3C8]">
          Dashboard ✓ · {emailService === 'log' ? <span className="text-[#F2A38F]">Email ✗ not set up</span> : emailService ? 'Email ✓' : 'Email …'}
        </strong>
        <br />
        {whatsapp ? 'WhatsApp ✓' : 'WhatsApp — needs Business API'}
      </div>
      <div className="mt-3 hidden px-1.5 text-xs text-[#D8BF98] lg:block">
        <div className="truncate" title={email ?? ''}>
          {email}
        </div>
        <button type="button" onClick={() => supabase.auth.signOut()} className="mt-1.5 cursor-pointer border-0 bg-transparent p-0 text-xs font-bold text-[#E9C46A] underline">
          Sign out
        </button>
      </div>
    </nav>
  )
}
