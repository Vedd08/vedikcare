/**
 * Coupon maths, shared by the server (which decides) and the browser (which only displays
 * what the server returned). All amounts are integer paise.
 */
import { formatPaise } from '../content/site.js'

export type CouponRule = {
  kind: 'percent' | 'flat'
  /** percent: whole percent (1–90) · flat: paise */
  value: number
  /** Cap for percent coupons (paise); null = no cap */
  maxDiscountPaise: number | null
  minOrderPaise: number
}

export const COUPON_RE = /^[A-Z0-9]{3,20}$/

/** "  diwali 20 " → "DIWALI20" */
export const normalizeCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20)

/**
 * The discount on the product subtotal (shipping is never discounted). Rounded down to the
 * paisa, capped, and never so large that the order total falls below ₹1 (Razorpay's minimum).
 */
export function couponDiscountPaise(rule: CouponRule, subtotalPaise: number, shippingPaise = 0): number {
  let d = rule.kind === 'percent' ? Math.floor((subtotalPaise * rule.value) / 100) : rule.value
  if (rule.kind === 'percent' && rule.maxDiscountPaise !== null) d = Math.min(d, rule.maxDiscountPaise)
  d = Math.min(d, subtotalPaise, subtotalPaise + shippingPaise - 100)
  return Math.max(0, d)
}

/** "20% off (up to ₹300)" / "₹200 off" + minimum order note. */
export function describeCoupon(rule: CouponRule) {
  const off = rule.kind === 'percent' ? `${rule.value}% off` : `${formatPaise(rule.value, 'never')} off`
  const cap = rule.kind === 'percent' && rule.maxDiscountPaise ? ` (up to ${formatPaise(rule.maxDiscountPaise, 'never')})` : ''
  const min = rule.minOrderPaise > 0 ? ` on orders over ${formatPaise(rule.minOrderPaise, 'never')}` : ''
  return `${off}${cap}${min}`
}
