/**
 * Insert a new order from validated checkout data. Amounts are recomputed here from
 * site.ts (delivery is free; COD adds COD_FEE_PAISE) — never taken from the client.
 */
import { MRP_PAISE, PRICE_PAISE } from '../src/content/site.js'
import type { CheckoutData } from '../src/shared/checkout.js'
import { computeTotals, FREE_DELIVERY } from '../src/shared/pricing.js'
import { stateCode } from '../src/shared/states.js'
import { loadConfig, type Config } from './config.js'
import { db, must } from './db.js'
import type { OrderRow } from './types.js'

/** A coupon already validated by checkCoupon() (server/coupons.ts). */
export type AppliedCoupon = { id: string; code: string; discountPaise: number }

export async function insertOrder(input: CheckoutData, cfg: Config = loadConfig(), coupon: AppliedCoupon | null = null): Promise<OrderRow> {
  const t = computeTotals(input.qty, FREE_DELIVERY, coupon?.discountPaise ?? 0, input.paymentMethod)
  const code = stateCode(input.state)
  if (!code) throw new Error('unknown state')
  const row = {
    is_test: cfg.paymentsMode === 'test',
    email: input.email,
    mobile: input.mobile,
    name: input.name,
    line1: input.line1,
    line2: input.line2,
    landmark: input.landmark ?? '',
    pincode: input.pincode,
    city: input.city,
    state: input.state,
    state_code: code,
    // A business GST invoice needs a registered seller.
    gstin: input.wantsGst && cfg.gst.registered ? input.gstin : null,
    business_name: input.wantsGst && cfg.gst.registered ? input.businessName : null,
    qty: t.qty,
    unit_price_paise: PRICE_PAISE,
    unit_mrp_paise: MRP_PAISE,
    subtotal_paise: t.subtotalPaise,
    discount_paise: t.discountPaise,
    shipping_paise: t.shippingPaise,
    coupon_id: coupon?.id ?? null,
    coupon_code: coupon?.code ?? null,
    coupon_discount_paise: t.couponDiscountPaise,
    cod_fee_paise: t.codFeePaise,
    // COD orders are COD from the start (they never go through Razorpay).
    payment_method: input.paymentMethod === 'cod' ? 'cod' : null,
    total_paise: t.totalPaise,
    currency: 'INR',
  }
  // Numbering was restarted at VC-000001 while later numbers (VC-000104…) are kept. Each try takes the
  // next number, so one that is already in use is skipped instead of failing the customer's order.
  let res = await db().from('orders').insert(row).select('*').single()
  for (let i = 0; i < 20 && res.error?.code === '23505' && /order_no/.test(res.error.message); i++) res = await db().from('orders').insert(row).select('*').single()
  const order = must(res, 'insert order') as OrderRow
  must(await db().from('order_events').insert({ order_id: order.id, type: 'created', source: 'checkout', detail: { qty: t.qty, total_paise: t.totalPaise, coupon: coupon?.code ?? null, method: input.paymentMethod } }), 'insert event')
  return order
}

/** Attach the Razorpay order id (receipt = our order number). */
export async function setRazorpayOrderId(orderId: string, razorpayOrderId: string) {
  must(await db().from('orders').update({ razorpay_order_id: razorpayOrderId }).eq('id', orderId), 'set razorpay order id')
}
