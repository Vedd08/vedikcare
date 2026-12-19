import { z } from 'zod'
import { loadConfig } from '../../server/config.js'
import { startLogin } from '../../server/customer-auth.js'
import { loginCode } from '../../server/emails.js'
import { json, log } from '../../server/http.js'
import { mailTransport, sendMail } from '../../server/mail.js'
import { allow, clientIp } from '../../server/rate-limit.js'

const body = z.object({ email: z.string().trim().toLowerCase().max(120).pipe(z.email()) })

/**
 * POST /api/account/code { email } — email a 6-digit sign-in code.
 *   200 { ok } + the pending sign-in cookie · 400 not an email · 429 too many codes · 503 email not available
 * Says nothing about whether the address has ordered before.
 */
export async function POST(request: Request) {
  try {
    const parsed = body.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return json({ error: 'Enter a valid email address.' }, { status: 400 })
    const { email } = parsed.data
    // Per address: stops a stranger flooding someone's inbox. Per IP: higher, mobile networks share addresses.
    if (!(await allow('login-code-ip', clientIp(request), 30, 3600)) || !(await allow('login-code-email', email, 5, 3600))) {
      return json({ error: 'Too many codes requested. Please use the last code we sent, or try again in an hour.' }, { status: 429 })
    }
    if (mailTransport() === 'log') {
      log('login_code_no_mail')
      return json({ error: 'We can’t send emails right now.' }, { status: 503 })
    }
    const login = startLogin(request, email)
    await sendMail({ to: [email], ...loginCode(login.code, loadConfig()), idempotencyKey: `login-${login.nonce}` })
    return json({ ok: true }, { headers: { 'set-cookie': login.cookie } })
  } catch (err) {
    log('login_code_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'We couldn’t send the code right now. Please try again.' }, { status: 503 })
  }
}
