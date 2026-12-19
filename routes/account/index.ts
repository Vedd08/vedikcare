import { clearLogin, clearSession, customerEmail } from '../../server/customer-auth.js'
import { json, log } from '../../server/http.js'

/** GET /api/account → { email } of the signed-in customer, or { email: null }. */
export function GET(request: Request) {
  try {
    return json({ email: customerEmail(request) })
  } catch (err) {
    log('account_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}

/** DELETE /api/account — sign out on this browser. */
export function DELETE(request: Request) {
  const headers = new Headers()
  headers.append('set-cookie', clearSession(request))
  headers.append('set-cookie', clearLogin(request))
  headers.set('cache-control', 'no-store')
  return new Response(null, { status: 204, headers })
}
