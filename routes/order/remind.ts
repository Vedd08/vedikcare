import { z } from 'zod'
import { loadConfig } from '../../server/config.js'
import { db } from '../../server/db.js'
import { orderLinks } from '../../server/emails.js'
import { json, log } from '../../server/http.js'
import { mailTransport, sendMail } from '../../server/mail.js'
import { allow, clientIp } from '../../server/rate-limit.js'
import type { OrderRow } from '../../server/types.js'
import { MOBILE_RE, normalizeMobile } from '../../src/shared/checkout.js'

const body = z.object({ contact: z.string().trim().max(120) })

type Found = Pick<OrderRow, 'order_no' | 'created_at' | 'total_paise' | 'public_token' | 'name' | 'is_test' | 'email'>

/** One email per address on file, each listing only its own orders (newest first). */
export function groupByEmail(orders: Found[]) {
  const m = new Map<string, Found[]>()
  for (const o of orders) m.set(o.email, [...(m.get(o.email) ?? []), o])
  return [...m.entries()]
}

/**
 * POST /api/order/remind { contact } — "Forgot your order number?" on /track.
 * Finds confirmed orders (paid or cash on delivery) for that email or mobile and emails their links
 * to the email address used at checkout — never shown on screen, so knowing someone's number
 * doesn't reveal their orders. The answer is the same whether or not anything was found.
 *   200 { ok } · 400 not an email / mobile · 429 too many requests
 */
export async function POST(request: Request) {
  try {
    if (!(await allow('order-remind', clientIp(request), 5, 3600))) {
      return json({ error: 'Too many requests. Please wait an hour and try again, or contact us.' }, { status: 429 })
    }
    const parsed = body.safeParse(await request.json().catch(() => null))
    const contact = parsed.success ? parsed.data.contact.toLowerCase() : ''
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)
    const mobile = normalizeMobile(contact)
    if (!isEmail && !MOBILE_RE.test(mobile)) return json({ error: 'Enter the email or 10-digit mobile number you used at checkout.' }, { status: 400 })

    if (mailTransport() === 'log') {
      log('order_remind_no_mail')
      return json({ error: 'We can’t send emails right now. Please contact us and we’ll send your order number.' }, { status: 503 })
    }

    const ok = json({ ok: true })
    // At most 3 emails a day per email / mobile, whoever asks.
    if (!(await allow('order-remind-contact', isEmail ? contact : mobile, 3, 86_400))) return ok

    let q = db().from('orders').select('order_no, created_at, total_paise, public_token, name, is_test, email').in('payment_status', ['paid', 'cod', 'refunded', 'partially_refunded'])
    q = isEmail ? q.eq('email', contact) : q.eq('mobile', mobile)
    const r = await q.order('created_at', { ascending: false }).limit(5)
    if (r.error) throw new Error(r.error.message)
    const orders = (r.data ?? []) as Found[]
    if (!orders.length) {
      log('order_remind', { found: 0 })
      return ok
    }
    const cfg = loadConfig()
    const day = new Date().toISOString().slice(0, 10)
    for (const [email, own] of groupByEmail(orders)) {
      await sendMail({ to: [email], ...orderLinks(own, cfg), idempotencyKey: `order-remind-${own[0]!.order_no}-${day}-${Date.now()}` })
    }
    log('order_remind', { found: orders.length })
    return ok
  } catch (err) {
    log('order_remind_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'We couldn’t send the email right now. Please try again, or contact us.' }, { status: 500 })
  }
}
