import { z } from 'zod'
import { clearLogin, CODE_MINUTES, codeMatches, pendingLogin, sessionCookie } from '../../server/customer-auth.js'
import { json, log } from '../../server/http.js'
import { allow } from '../../server/rate-limit.js'

const body = z.object({ code: z.string().trim().regex(/^\d{6}$/) })
const WINDOW = CODE_MINUTES * 60 * 2

/**
 * POST /api/account/verify { code } — finish signing in with the emailed code.
 *   200 { email } + session cookie · 400 wrong code · 410 expired or already used · 429 too many guesses
 */
export async function POST(request: Request) {
  try {
    const parsed = body.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return json({ error: 'Enter the 6-digit code from the email.' }, { status: 400 })
    const pending = pendingLogin(request)
    if (!pending) return json({ error: 'This code has expired. Please ask for a new one.', expired: true }, { status: 410 })
    if (!(await allow('login-guess', pending.nonce, 5, WINDOW))) {
      return json({ error: 'Too many wrong codes. Please ask for a new one.', expired: true }, { status: 429 })
    }
    if (!codeMatches(pending, parsed.data.code)) return json({ error: 'That code isn’t right. Please check the email and try again.' }, { status: 400 })
    if (!(await allow('login-used', pending.nonce, 1, WINDOW))) return json({ error: 'This code was already used. Please ask for a new one.', expired: true }, { status: 410 })

    const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    headers.append('set-cookie', sessionCookie(request, pending.email))
    headers.append('set-cookie', clearLogin(request))
    return new Response(JSON.stringify({ email: pending.email }), { headers })
  } catch (err) {
    log('login_verify_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Something went wrong. Please try again.' }, { status: 503 })
  }
}
