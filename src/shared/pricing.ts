/**
 * Order pricing — shared by the browser and the server functions, so the amount
 * the customer sees is computed by exactly the same code the server charges with.
 * All money is integer paise.
 */
import { COD_FEE_PAISE, formatPaise, MRP_PAISE, PRICE_PAISE } from '../content/site.js'

/**
 * Delivery is free on every order (decided 13 Dec 2026): prepaid orders pay nothing for it, and
 * cash-on-delivery orders pay only the flat COD charge (COD_FEE_PAISE). The courier's live rate
 * (server/shadowfax.ts) still decides whether we deliver to a pincode, the delivery date and
 * whether cash on delivery is offered there, but it is never added to the price.
 *
 * Shipping is how the server config records the courier: { status: 'live' } with Shadowfax
 * connected, otherwise FREE_DELIVERY. Orders are always priced with FREE_DELIVERY; a non-zero
 * { status: 'set' } only exists on orders placed before delivery became free.
 */
export type Shipping = { status: 'live' } | { status: 'set'; paise: number }

export const FREE_DELIVERY: Shipping = { status: 'set', paise: 0 }

export const shippingPaise = (s: Shipping) => (s.status === 'set' ? s.paise : 0)

export const shippingLabel = (s: Shipping) => (shippingPaise(s) === 0 ? 'Free' : formatPaise(shippingPaise(s)))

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

/**
 * `couponDiscount` comes from couponDiscountPaise() (src/shared/coupons.ts), decided on the server.
 * Cash on delivery adds the flat COD charge (once per order, whatever the qty); coupons never
 * discount it (they apply to the subtotal).
 */
export function computeTotals(qty: number, shipping: Shipping, couponDiscount = 0, method: PaymentMethod = 'online'): Totals {
  if (!Number.isInteger(qty) || qty < 1) throw new Error('qty must be a positive integer')
  if (!Number.isInteger(couponDiscount) || couponDiscount < 0) throw new Error('couponDiscount must be a non-negative integer')
  const mrp = MRP_PAISE * qty
  const subtotal = PRICE_PAISE * qty
  const ship = shippingPaise(shipping)
  const cod = method === 'cod' ? COD_FEE_PAISE : 0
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
