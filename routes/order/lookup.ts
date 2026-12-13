import { z } from 'zod'
import { db } from '../../server/db.js'
import { json, log } from '../../server/http.js'
import { allow, clientIp } from '../../server/rate-limit.js'
import { MOBILE_RE, normalizeMobile } from '../../src/shared/checkout.js'
import { ORDER_REF_ERRORS, parseOrderRef } from '../../src/shared/order-ref.js'

export { normalizeOrderNo, parseOrderRef } from '../../src/shared/order-ref.js'

const body = z.object({
  orderNo: z.string().trim().max(40),
  contact: z.string().trim().max(120),
})

/**
 * POST /api/order/lookup { orderNo, contact } — the /track page. orderNo is our order number or the
 * courier tracking number; contact is the email or the 10-digit mobile used at checkout; both must
 * match. Returns the order page token. (No order number? /api/order/remind emails the links.)
 *   200 { token } · 400 bad input · 404 no match (same answer either way) · 429 too many attempts
 */
export async function POST(request: Request) {
  try {
    if (!(await allow('order-lookup', clientIp(request), 10, 900))) {
      return json({ error: 'Too many attempts. Please wait 15 minutes and try again.' }, { status: 429 })
    }
    const parsed = body.safeParse(await request.json().catch(() => null))
    if (!parsed.success || !parsed.data.orderNo || !parsed.data.contact) return json({ error: 'Enter your order number and the email or mobile you used.' }, { status: 400 })
    const ref = parseOrderRef(parsed.data.orderNo)
    if (ref.kind === 'mobile' || ref.kind === 'invalid') return json({ error: ORDER_REF_ERRORS[ref.kind], field: 'orderNo' }, { status: 400 })

    const contact = parsed.data.contact.toLowerCase()
    const isEmail = contact.includes('@')
    const mobile = normalizeMobile(contact)
    if (!isEmail && !MOBILE_RE.test(mobile)) return json({ error: 'Enter the email or 10-digit mobile number you used at checkout.', field: 'contact' }, { status: 400 })

    let q = db().from('orders').select('public_token')
    q = ref.kind === 'order' ? q.eq('order_no', ref.orderNo) : q.eq('tracking_no', ref.trackingNo)
    q = isEmail ? q.eq('email', contact) : q.eq('mobile', mobile)
    const r = await q.order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (r.error) throw new Error(r.error.message)
    if (!r.data) return json({ error: 'We couldn’t find an order with those details. Check the order number and that the email or mobile is the one you used at checkout.' }, { status: 404 })
    return json({ token: (r.data as { public_token: string }).public_token })
  } catch (err) {
    log('order_lookup_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
