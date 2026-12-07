import { loadConfig, type Config } from '../../server/config.js'
import { checkCoupon } from '../../server/coupons.js'
import { insertOrder, setRazorpayOrderId, type AppliedCoupon } from '../../server/create-order.js'
import { json, log } from '../../server/http.js'
import { allow, clientIp } from '../../server/rate-limit.js'
import { createRazorpayOrder, RazorpayError, razorpayKeys } from '../../server/razorpay.js'
import { checkoutSchema, fieldErrors } from '../../src/shared/checkout.js'
import { computeTotals } from '../../src/shared/pricing.js'

/**
 * POST /api/orders/create — body: the checkout form (src/shared/checkout.ts) + qty.
 * Validates it again (and the coupon, if any — 400 { coupon: message } when it no longer applies),
 * saves the order with amounts computed here (never from the client),
 * creates the Razorpay order (receipt = our order number) and returns what Checkout needs:
 *   200 { orderNo, razorpayOrderId, amount, currency, keyId, test }
 *   400 invalid details · 401 Razorpay rejected our keys · 429 too many attempts
 *   500 Razorpay or database error · 503 payments not configured
 * An order whose Razorpay call fails stays "created" and is abandoned by the cron job.
 */
export async function POST(request: Request) {
  let cfg: Config
  let keyId: string
  try {
    cfg = loadConfig()
    keyId = razorpayKeys().keyId
  } catch (err) {
    log('payments_config_error', { message: err instanceof Error ? err.message : 'unknown' })
    return json({ error: 'Online payment isn’t available right now. Please try again later.' }, { status: 503 })
  }

  try {
    if (!(await allow('orders-create', clientIp(request), 10, 600))) {
      return json({ error: 'Too many attempts. Please wait a few minutes and try again.' }, { status: 429 })
    }

    const parsed = checkoutSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return json({ error: 'Please check the highlighted details.', fields: fieldErrors(parsed.error) }, { status: 400 })
    const base = computeTotals(parsed.data.qty, cfg.shipping)
    if (base.totalPaise < 100) return json({ error: 'The order total must be at least ₹1.' }, { status: 400 })

    let coupon: AppliedCoupon | null = null
    if (parsed.data.couponCode) {
      const check = await checkCoupon(parsed.data.couponCode, {
        subtotalPaise: base.subtotalPaise,
        shippingPaise: base.shippingPaise,
        email: parsed.data.email,
        mobile: parsed.data.mobile,
      })
      if (!check.ok) return json({ error: check.message, coupon: check.message }, { status: 400 })
      coupon = { id: check.coupon.id, code: check.coupon.code, discountPaise: check.discountPaise }
    }

    const order = await insertOrder(parsed.data, cfg, coupon)
    const rzp = await createRazorpayOrder({ amountPaise: order.total_paise, currency: order.currency, receipt: order.order_no, orderId: order.id })
    await setRazorpayOrderId(order.id, rzp.id)
    log('order_created', { order_no: order.order_no, amount_paise: rzp.amount, coupon: order.coupon_code ?? undefined, test: order.is_test })

    return json({ orderNo: order.order_no, razorpayOrderId: rzp.id, amount: rzp.amount, currency: rzp.currency, keyId, test: cfg.paymentsMode === 'test' })
  } catch (err) {
    if (err instanceof RazorpayError) {
      log('razorpay_order_error', { status: err.status, code: err.code })
      if (err.status === 401) return json({ error: 'The payment gateway is misconfigured. Please try again later.' }, { status: 401 })
      return json({ error: 'We couldn’t start the payment. Please try again.' }, { status: 500 })
    }
    log('order_create_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
