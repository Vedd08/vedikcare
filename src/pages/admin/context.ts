import { useOutletContext } from 'react-router'

/** What every admin page gets from the shell (useAdmin()). */
export type AdminCtx = {
  email: string
  /** Bottom toast */
  notify: (message: string) => void
  /** 401 → sign-in page · 403 → "not an admin" screen · anything else → toast */
  handleError: (err: unknown, fallback: string) => void
  /** New paid orders waiting to be packed (sidebar badge) */
  setToPack: (n: number) => void
  setWhatsapp: (on: boolean) => void
  /** How the site sends email: 'log' = no email service set up (nothing reaches anyone). */
  setEmailService: (s: EmailService) => void
}

export type EmailService = 'resend' | 'smtp' | 'log'

export const useAdmin = () => useOutletContext<AdminCtx>()

/** ISO → value for <input type="datetime-local"> in the browser's time zone. */
export const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null)
