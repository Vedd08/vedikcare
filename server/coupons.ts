/**
 * Coupon validation (server only — the browser never decides a discount).
 * A coupon applies when it is active, inside its dates, under its usage limit (paid uses),
 * the subtotal meets its minimum, and — if once per customer — this email / mobile has no
 * paid order with it yet. The discount itself comes from couponDiscountPaise() (shared).
 */
import { couponDiscountPaise, COUPON_RE, describeCoupon, normalizeCode, type CouponRule } from '../src/shared/coupons.js'
import { formatPaise } from '../src/content/site.js'
import { db, must } from './db.js'
import type { CouponRow } from './types.js'

export const ruleOf = (c: Pick<CouponRow, 'kind' | 'value' | 'max_discount_paise' | 'min_order_paise'>): CouponRule => ({
  kind: c.kind,
  value: c.value,
  maxDiscountPaise: c.max_discount_paise,
  minOrderPaise: c.min_order_paise,
})

export type CouponCheck =
  | { ok: true; coupon: CouponRow; discountPaise: number; summary: string }
  | { ok: false; message: string }

/** Is the coupon live right now (ignoring order-specific rules)? */
export function isLive(c: CouponRow, now = Date.now()) {
  return c.active && (!c.starts_at || Date.parse(c.starts_at) <= now) && (!c.ends_at || Date.parse(c.ends_at) > now) && (c.usage_limit === null || c.used_count < c.usage_limit)
}

export async function checkCoupon(
  rawCode: string,
  order: { subtotalPaise: number; shippingPaise: number; email?: string; mobile?: string },
  now = Date.now(),
): Promise<CouponCheck> {
  const code = normalizeCode(rawCode)
  if (!COUPON_RE.test(code)) return { ok: false, message: 'Enter a valid coupon code.' }
  const c = must(await db().from('coupons').select('*').eq('code', code).maybeSingle(), 'load coupon') as CouponRow | null
  if (!c || !c.active) return { ok: false, message: `“${code}” isn’t a valid coupon.` }
  if (c.starts_at && Date.parse(c.starts_at) > now) return { ok: false, message: `“${code}” isn’t active yet.` }
  if (c.ends_at && Date.parse(c.ends_at) <= now) return { ok: false, message: `“${code}” has expired.` }
  if (c.usage_limit !== null && c.used_count >= c.usage_limit) return { ok: false, message: `“${code}” has been fully used.` }
  if (order.subtotalPaise < c.min_order_paise) {
    return { ok: false, message: `“${code}” needs an order of at least ${formatPaise(c.min_order_paise, 'never')}.` }
  }
  if (c.once_per_customer && (order.email || order.mobile)) {
    // Emails are stored lower-cased (checkout schema); quote the value for PostgREST's or().
    const email = order.email?.toLowerCase().replace(/["\\]/g, '')
    const who = [email ? `email.eq."${email}"` : '', order.mobile ? `mobile.eq.${order.mobile.replace(/\D/g, '')}` : '']
      .filter(Boolean)
      .join(',')
    const used = await db()
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('coupon_id', c.id)
      .in('payment_status', ['paid', 'cod', 'refunded', 'partially_refunded'])
      .or(who)
    if (used.error) throw new Error(`coupon usage: ${used.error.message}`)
    if ((used.count ?? 0) > 0) return { ok: false, message: `You’ve already used “${code}”.` }
  }
  const discountPaise = couponDiscountPaise(ruleOf(c), order.subtotalPaise, order.shippingPaise)
  if (discountPaise <= 0) return { ok: false, message: `“${code}” doesn’t reduce this order.` }
  return { ok: true, coupon: c, discountPaise, summary: c.description || describeCoupon(ruleOf(c)) }
}
