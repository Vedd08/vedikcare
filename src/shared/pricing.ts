/**
 * Order pricing — shared by the browser and the server functions, so the amount
 * the customer sees is computed by exactly the same code the server charges with.
 * All money is integer paise.
 */
import { COD_FEE_PAISE_PER_BOX, formatPaise, MRP_PAISE, PRICE_PAISE } from '../content/site.js'

/**
 * Shipping is either live or ONE config value, SHIPPING_PAISE:
 *   live          → Shiprocket's courier rate for the delivery pincode (server/shiprocket.ts). Until a
 *                   pincode is known it counts as 0 and reads "Calculated at checkout"; the order is
 *                   priced with { status: 'set', paise: quote } once the server has the rate.
 *   unset / empty → "To be confirmed" (charged as 0)
 *   "0"           → "Free"
 *   "4900"        → ₹49.00 added to the order
 */
export type Shipping = { status: 'tbc' } | { status: 'live' } | { status: 'set'; paise: number }

export function parseShipping(raw: string | undefined | null): Shipping {
  if (raw === undefined || raw === null || raw.trim() === '') return { status: 'tbc' }
  const paise = Number(raw)
  if (!Number.isInteger(paise) || paise < 0) throw new Error(`SHIPPING_PAISE must be a whole number of paise, got "${raw}"`)
  return { status: 'set', paise }
}

export const shippingPaise = (s: Shipping) => (s.status === 'set' ? s.paise : 0)

export function shippingLabel(s: Shipping) {
  if (s.status === 'tbc') return 'To be confirmed'
  if (s.status === 'live') return 'Calculated at checkout'
  return s.paise === 0 ? 'Free' : formatPaise(s.paise)
}

export type Totals = {
  qty: number
  /** MRP × qty */
  mrpPaise: number
  /** Selling price × qty (GST-inclusive) */
  subtotalPaise: number
  /** MRP − selling price, × qty */
  discountPaise: number
  /** Coupon discount on the subtotal (0 without a coupon) */
  couponDiscountPaise: number
  shippingPaise: number
  /** Cash on delivery charge (0 for online payment) */
  codFeePaise: number
  /** What the customer pays */
  totalPaise: number
}

export type PaymentMethod = 'online' | 'cod'

/** The COD charge for `qty` boxes. */
export const codFeePaise = (qty: number) => COD_FEE_PAISE_PER_BOX * qty

/**
 * `couponDiscount` comes from couponDiscountPaise() (src/shared/coupons.ts), decided on the server.
 * Cash on delivery adds the COD charge; coupons never discount it (they apply to the subtotal).
 */
export function computeTotals(qty: number, shipping: Shipping, couponDiscount = 0, method: PaymentMethod = 'online'): Totals {
  if (!Number.isInteger(qty) || qty < 1) throw new Error('qty must be a positive integer')
  if (!Number.isInteger(couponDiscount) || couponDiscount < 0) throw new Error('couponDiscount must be a non-negative integer')
  const mrp = MRP_PAISE * qty
  const subtotal = PRICE_PAISE * qty
  const ship = shippingPaise(shipping)
  const cod = method === 'cod' ? codFeePaise(qty) : 0
  return {
    qty,
    mrpPaise: mrp,
    subtotalPaise: subtotal,
    discountPaise: mrp - subtotal,
    couponDiscountPaise: couponDiscount,
    shippingPaise: ship,
    codFeePaise: cod,
    totalPaise: subtotal - couponDiscount + ship + cod,
  }
}
