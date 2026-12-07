import { z } from 'zod'
import { db } from '../../server/db.js'
import { json, log } from '../../server/http.js'
import { allow, clientIp } from '../../server/rate-limit.js'

const body = z.object({
  orderNo: z.string().trim().max(20),
  contact: z.string().trim().max(120),
})

/** "vc 321", "VC-000321", "321" → "VC-000321" */
export function normalizeOrderNo(raw: string) {
  const digits = raw.replace(/\D/g, '')
  return digits ? `VC-${digits.padStart(6, '0')}` : ''
}

/**
 * POST /api/order/lookup { orderNo, contact } — the /track page. Contact is the email or the
 * 10-digit mobile used at checkout; both must match. Returns the order page token.
 *   200 { token } · 404 no match (same answer either way) · 429 too many attempts
 */
export async function POST(request: Request) {
  try {
    if (!(await allow('order-lookup', clientIp(request), 10, 900))) {
      return json({ error: 'Too many attempts. Please wait 15 minutes and try again.' }, { status: 429 })
    }
    const parsed = body.safeParse(await request.json().catch(() => null))
    const orderNo = parsed.success ? normalizeOrderNo(parsed.data.orderNo) : ''
    if (!parsed.success || !orderNo) return json({ error: 'Enter your order number and the email or mobile you used.' }, { status: 400 })

    const contact = parsed.data.contact.toLowerCase()
    const mobile = contact.replace(/\D/g, '').slice(-10)
    const isEmail = contact.includes('@')
    if (!isEmail && mobile.length !== 10) return json({ error: 'Enter the email or 10-digit mobile number you used at checkout.' }, { status: 400 })

    const q = db().from('orders').select('public_token').eq('order_no', orderNo)
    const r = await (isEmail ? q.eq('email', contact) : q.eq('mobile', mobile)).maybeSingle()
    if (r.error) throw new Error(r.error.message)
    if (!r.data) return json({ error: 'We couldn’t find an order with those details. Check the order number in your confirmation email.' }, { status: 404 })
    return json({ token: (r.data as { public_token: string }).public_token })
  } catch (err) {
    log('order_lookup_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
