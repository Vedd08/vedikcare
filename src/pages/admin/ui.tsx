import { useEffect, type ReactNode } from 'react'

/** Page frame: test strip, heading, optional actions, then the page. */
export function AdminPage({ title, sub, actions, children }: { title: string; sub?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-5 p-4 sm:p-6 lg:px-6 lg:py-[26px]">
      <title>{`${title} · VedikCare admin`}</title>
      {!__PAYMENTS_LIVE__ && <div className="rounded-xl bg-[#FBE7B8] px-4 py-2 text-[12.5px] font-bold text-[#6B4A06]">TEST MODE — orders and payments here are not real.</div>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="m-0 font-display text-[32px] font-extrabold">{title}</h1>
          {sub && <p className="mt-0.5 text-[13px] font-medium text-muted">{sub}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

/** Side panel shared by the coupon and offer forms. */
export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <>
      <button type="button" tabIndex={-1} aria-label="Close" onClick={onClose} className="fixed inset-0 z-[55] cursor-pointer border-0 bg-[rgba(43,20,11,.35)] p-0 xl:hidden" />
      <aside aria-label={title} className="adm-slide fixed inset-y-0 right-0 z-[60] flex w-[min(420px,100%)] flex-col gap-4 overflow-y-auto border-l border-gold-text/18 bg-[#FBF5EC] px-6 py-[26px] xl:sticky xl:top-0 xl:z-auto xl:h-svh xl:flex-none">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-[22px] font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-9 cursor-pointer items-center justify-center rounded-full border-0 bg-[#EADCC8]">
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4A2416" strokeWidth="2.4" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </aside>
    </>
  )
}

export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string; children: ReactNode; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="co-lbl">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-err`} className="m-0 mt-1 text-[12px] font-bold text-[#8E2B1F]">
          {error}
        </p>
      ) : (
        hint && <p className="m-0 mt-1 text-[11.5px] font-medium text-muted">{hint}</p>
      )}
    </div>
  )
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px] font-semibold text-body">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 accent-[#4A2416]" />
      <span>{children}</span>
    </label>
  )
}

/** Opens the customer's order page (what they see) in a new tab, or copies its link. */
export function TrackButtons({ token, orderNo, notify, compact = false }: { token: string; orderNo: string; notify: (m: string) => void; compact?: boolean }) {
  const url = `${window.location.origin}/order/${token}`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      notify(`Tracking link for ${orderNo} copied`)
    } catch {
      notify('Couldn’t copy — open the page and copy the address')
    }
  }
  const cls = compact ? '!px-3 !py-1.5 !text-[12px]' : '!px-3.5 !py-2.5'
  return (
    <span className="inline-flex flex-wrap gap-2">
      <a href={url} target="_blank" rel="noopener" className={`adm-btn adm-btn-primary inline-flex items-center gap-1.5 no-underline ${cls}`} aria-label={`Track order ${orderNo} (opens the customer’s order page)`}>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />
        </svg>
        Track order
      </a>
      {!compact && (
        <button type="button" onClick={copy} className={`adm-btn adm-btn-outline ${cls}`}>
          Copy link
        </button>
      )}
    </span>
  )
}
