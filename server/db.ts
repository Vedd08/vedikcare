import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Service-role Supabase client (server only — bypasses RLS). Never import this from src/.
 */
let client: SupabaseClient | null = null

const env = (...names: string[]) => names.map((n) => process.env[n]?.trim()).find(Boolean)

/**
 * The project URL. Vercel's Supabase integration may create only the NEXT_PUBLIC_ copy,
 * depending on the prefix chosen when it was installed.
 */
export const supabaseUrl = () => env('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'VITE_SUPABASE_URL') ?? ''

export function db(): SupabaseClient {
  if (client) return client
  const url = supabaseUrl()
  // Legacy service_role JWT, or the newer sb_secret_ key the integration creates for new projects.
  const key = env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY')
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) must be set')
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  return client
}

/** Throw on a Supabase error; return the data otherwise. */
export function must<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`)
  return res.data
}

export const INVOICE_BUCKET = 'invoices'

/** True when SUPABASE_URL points at this machine (local Docker). */
export function isLocalDatabase(url = supabaseUrl()) {
  try {
    const host = new URL(url).hostname
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === 'host.docker.internal'
  } catch {
    return false
  }
}
