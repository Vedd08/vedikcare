import { create } from 'zustand'

/**
 * The signed-in customer (server/customer-auth.ts keeps the session in an HttpOnly cookie; this is
 * only what the page shows). Browsing is open to everyone; adding to the cart and buying ask to sign in.
 */
type AccountState = {
  /** undefined = not asked the server yet, null = not signed in */
  email: string | null | undefined
  loginOpen: boolean
  /** What the visitor was doing when we asked them to sign in. */
  next: (() => void) | null
  load: () => Promise<void>
  /** Run `next` now if signed in, otherwise after signing in. */
  requireLogin: (next: () => void) => void
  signedIn: (email: string) => void
  closeLogin: () => void
  signOut: () => Promise<void>
}

let loading: Promise<void> | null = null

export const useAccount = create<AccountState>()((set, get) => {
  return {
    email: undefined,
    loginOpen: false,
    next: null,
    load: () =>
      (loading ??= fetch('/api/account')
        .then(async (r) => (r.ok ? ((await r.json()) as { email: string | null }).email : null))
        .catch(() => null)
        .then((email) => {
          if (get().email === undefined) set({ email })
        })),
    requireLogin: (next) => {
      const go = () => {
        if (get().email) next()
        else set({ loginOpen: true, next })
      }
      if (get().email === undefined) void get().load().then(go)
      else go()
    },
    signedIn: (email) => {
      const { next } = get()
      set({ email, loginOpen: false, next: null })
      next?.()
    },
    closeLogin: () => set({ loginOpen: false, next: null }),
    signOut: async () => {
      await fetch('/api/account', { method: 'DELETE' })
      set({ email: null })
    },
  }
})
