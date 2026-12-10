import { loadConfig, type Config } from '../../server/config.js'
import { checkCoupon } from '../../server/coupons.js'
import { insertOrder, setRazorpayOrderId, type AppliedCoupon } from '../../server/create-order.js'
import { db, must } from '../../server/db.js'
import { json, log } from '../../server/http.js'
import { runPostPayment } from '../../server/orders.js'
import { allow, clientIp } from '../../server/rate-limit.js'
import { createRazorpayOrder, RazorpayError, razorpayKeys } from '../../server/razorpay.js'
import { quoteShadowfax } from '../../server/shadowfax.js'
import { checkoutSchema, deliversTo, fieldErrors, GUJARAT, GUJARAT_ONLY_TEXT } from '../../src/shared/checkout.js'
import { formatPaise } from '../../src/content/site.js'
import { computeTotals, type Shipping } from '../../src/shared/pricing.js'

/**
 * POST /api/orders/create — body: the checkout form (src/shared/checkout.ts) + qty.
 * Validates it again (and the coupon, if any — 400 { coupon: message } when it no longer applies),
 * saves the order with amounts computed here (never from the client),
 * creates the Razorpay order (receipt = our order number) and returns what Checkout needs:
 * With live shipping the body also carries `shippingPaise`, the rate the customer was shown; the
 * server gets the rate again and answers 409 { shippingPaise } if it changed.
 * Cash on delivery (paymentMethod 'cod', COD_ENABLED=true): no Razorpay — the order is confirmed
 * at once (invoice, emails, courier booking) and the customer goes straight to their order page.
 *   200 { orderNo, razorpayOrderId, amount, currency, keyId, test }  |  COD: { cod: true, orderNo, token }
 *   400 invalid details / pincode not serviceable · 401 Razorpay rejected our keys
 *   409 shipping rate changed · 429 too many attempts
 *   500 Razorpay or database error · 503 payments or shipping rates not available
 * An order whose Razorpay call fails stays "created" and is abandoned by the cron job.
 */
export async function POST(request: Request) {
  let cfg: Config
  try {
    cfg = loadConfig()
  } catch (err) {
    log('payments_config_error', { message: err instanceof Error ? err.message : 'unknown' })
    return json({ error: 'Ordering isn’t available right now. Please try again later.' }, { status: 503 })
  }

  try {
    if (!(await allow('orders-create', clientIp(request), 10, 600))) {
      return json({ error: 'Too many attempts. Please wait a few minutes and try again.' }, { status: 429 })
    }

    const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const parsed = checkoutSchema.safeParse(raw)
    if (!parsed.success) return json({ error: 'Please check the highlighted details.', fields: fieldErrors(parsed.error) }, { status: 400 })
    const cod = parsed.data.paymentMethod === 'cod'
    if (!deliversTo(!cfg.gst.registered, parsed.data.pincode, parsed.data.state)) {
      return json({ error: GUJARAT_ONLY_TEXT, fields: parsed.data.state === GUJARAT ? { pincode: GUJARAT_ONLY_TEXT } : { state: GUJARAT_ONLY_TEXT } }, { status: 400 })
    }

    let keyId = ''
    if (cod) {
      if (!cfg.codEnabled) return json({ error: 'Cash on delivery isn’t available. Please pay online.' }, { status: 400 })
      // Fake COD orders cost a courier trip both ways: at most 3 per mobile number a day.
      if (!(await allow('orders-cod', parsed.data.mobile, 3, 86_400))) {
        return json({ error: 'You’ve placed several cash-on-delivery orders today. Please pay online, or contact us.' }, { status: 429 })
      }
    } else {
      try {
        keyId = razorpayKeys().keyId
      } catch (err) {
        log('payments_config_error', { message: err instanceof Error ? err.message : 'unknown' })
        return json({ error: 'Online payment isn’t available right now. Please try again later.' }, { status: 503 })
      }
    }

    let shipping: Shipping = cfg.shipping
    if (shipping.status === 'live') {
      const q = await quoteShadowfax(parsed.data.pincode, parsed.data.qty)
      if (q.status === 'not_serviceable') {
        const msg = 'Sorry, we can’t deliver to this pincode yet.'
        return json({ error: msg, fields: { pincode: msg } }, { status: 400 })
      }
      if (q.status === 'unavailable') return json({ error: 'We couldn’t work out the shipping cost right now. Please try again in a minute.' }, { status: 503 })
      if (cod && !q.quote.cod) return json({ error: 'Cash on delivery isn’t available for this pincode. Please pay online.', codUnavailable: true }, { status: 400 })
      if (Number(raw?.shippingPaise) !== q.quote.paise) {
        return json(
          { error: `Shipping to ${parsed.data.pincode} is now ${formatPaise(q.quote.paise)}. Please check the new total and pay again.`, shippingPaise: q.quote.paise },
          { status: 409 },
        )
      }
      shipping = { status: 'set', paise: q.quote.paise }
    }

    const base = computeTotals(parsed.data.qty, shipping)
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

    const order = await insertOrder(parsed.data, { ...cfg, shipping }, coupon)

    if (cod) {
      const confirmed = must(
        await db().rpc('confirm_cod_order', { p_order: order.id, p_invoice_series: cfg.invoiceSeries, p_invoice_draft: cfg.invoiceDraft }),
        'confirm_cod_order',
      ) as string
      if (confirmed !== 'confirmed') throw new Error(`confirm_cod_order: ${confirmed}`)
      log('order_created', { order_no: order.order_no, amount_paise: order.total_paise, cod: true, coupon: order.coupon_code ?? undefined, test: order.is_test })
      // Invoice, emails and the courier booking; a failure here is retried by the cron job.
      await runPostPayment(order.id, cfg).catch(() => 'error')
      return json({ cod: true, orderNo: order.order_no, token: order.public_token })
    }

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
