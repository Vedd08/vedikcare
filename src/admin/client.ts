/**
 * Admin-only browser code: Supabase Auth (sign-in, invite/recovery password set) and a
 * fetch helper that sends the session token to /api/admin/*. Only the admin pages import
 * this, so it lives in their code-split chunk.
 */
import { createClient } from '@supabase/supabase-js'

// Baked in at build time by vite.config.ts (VITE_, NEXT_PUBLIC_ or unprefixed names all work).
const url = __SUPABASE_URL__ || undefined
const anon = __SUPABASE_ANON_KEY__ || undefined

export const supabaseConfigured = !!(url && anon)

export const supabase = createClient(url ?? 'http://localhost', anon ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'vc-admin-auth' },
})

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function token() {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export async function adminFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const t = await token()
  if (!t) throw new ApiError(401, 'Sign in required')
  const res = await fetch(path, {
    ...init,
    headers: { ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers, authorization: `Bearer ${t}` },
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`)
  }
  return res
}

export const adminJson = async <T>(path: string, init?: RequestInit) => (await (await adminFetch(path, init)).json()) as T
