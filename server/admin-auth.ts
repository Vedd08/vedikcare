/**
 * Admin API guard: a valid Supabase session (Bearer access token) whose email is on the
 * ADMIN_EMAILS allowlist. Sign-ups are disabled; admins are created/invited in Supabase.
 */
import { loadConfig } from './config.js'
import { db } from './db.js'
import { json, log } from './http.js'

export type Admin = { email: string }

export async function requireAdmin(request: Request): Promise<Admin | Response> {
  const auth = request.headers.get('authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (!token) return json({ error: 'Sign in required' }, { status: 401 })
  const { data, error } = await db().auth.getUser(token)
  if (error || !data.user?.email) return json({ error: 'Session expired — please sign in again' }, { status: 401 })
  const email = data.user.email.toLowerCase()
  if (!loadConfig().adminEmails.includes(email)) {
    log('admin_denied', { email_domain: email.split('@')[1] })
    return json({ error: 'This account is not an admin' }, { status: 403 })
  }
  return { email }
}

export const isResponse = (v: unknown): v is Response => v instanceof Response
