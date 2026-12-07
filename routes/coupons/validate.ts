import { z } from 'zod'
import { loadConfig } from '../../server/config.js'
import { checkCoupon } from '../../server/coupons.js'
import { json, log } from '../../server/http.js'
import { allow, clientIp } from '../../server/rate-limit.js'
import { computeTotals } from '../../src/shared/pricing.js'

const body = z.object({
  code: z.string().max(30),
  qty: z.number().int().min(1).max(20),
  email: z.string().trim().max(120).optional(),
  mobile: z.string().trim().max(20).optional(),
})

/**
 * POST /api/coupons/validate { code, qty, email?, mobile? } — the checkout's "Apply" button.
 * Only a preview: the discount is decided again when the order is created.
 *   200 { ok: true, code, discountPaise, totalPaise, summary } · 200 { ok: false, message }
 *   400 bad request · 429 too many attempts (stops code guessing)
 */
export async function POST(request: Request) {
  try {
    if (!(await allow('coupon-check', clientIp(request), 20, 600))) {
      return json({ ok: false, message: 'Too many attempts. Please wait a few minutes.' }, { status: 429 })
    }
    const parsed = body.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return json({ ok: false, message: 'Enter a coupon code.' }, { status: 400 })
    const { code, qty, email, mobile } = parsed.data
    const cfg = loadConfig()
    const base = computeTotals(qty, cfg.shipping)
    const check = await checkCoupon(code, { subtotalPaise: base.subtotalPaise, shippingPaise: base.shippingPaise, email: email || undefined, mobile: mobile || undefined })
    if (!check.ok) return json({ ok: false, message: check.message })
    const t = computeTotals(qty, cfg.shipping, check.discountPaise)
    return json({ ok: true, code: check.coupon.code, discountPaise: t.couponDiscountPaise, totalPaise: t.totalPaise, summary: check.summary })
  } catch (err) {
    log('coupon_check_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ ok: false, message: 'We couldn’t check that code. Please try again.' }, { status: 500 })
  }
}
