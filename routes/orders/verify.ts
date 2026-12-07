import { z } from 'zod'
import { loadConfig, type Config } from '../../server/config.js'
import { db, must } from '../../server/db.js'
import { badRequest, json, log } from '../../server/http.js'
import { markPaid, runPostPayment } from '../../server/orders.js'
import { allow, clientIp } from '../../server/rate-limit.js'
import { capturePayment, fetchPayment, isValidPaymentSignature, RazorpayError, type RazorpayPaymentRef } from '../../server/razorpay.js'

const bodySchema = z.object({
  razorpay_order_id: z.string().trim().regex(/^order_[A-Za-z0-9]{6,40}$/),
  razorpay_payment_id: z.string().trim().regex(/^pay_[A-Za-z0-9]{6,40}$/),
  razorpay_signature: z.string().trim().regex(/^[a-f0-9]{64}$/),
})

/**
 * POST /api/orders/verify — body: Checkout's success response
 *   { razorpay_order_id, razorpay_payment_id, razorpay_signature }.
 * 1. HMAC-SHA256(order_id|payment_id, key secret) must equal the signature, or 400 (never paid).
 * 2. The payment is fetched from Razorpay (amount, currency, method; captured if only
 *    authorized). If Razorpay can't be reached, the verified signature stands as proof and the
 *    stored order amount is used (Razorpay only accepts the order's exact amount).
 * 3. mark_order_paid checks order id + amount + currency (a mismatch flags the order for review),
 *    allocates the invoice number, then the invoice PDF + emails run (the cron retries failures).
 *   200 { status: 'paid', orderNo, token } (token → /order/:token) · 400 missing fields / bad signature / mismatch · 404 unknown order
 */
export async function POST(request: Request) {
  let cfg: Config
  try {
    cfg = loadConfig()
  } catch (err) {
    log('payments_config_error', { message: err instanceof Error ? err.message : 'unknown' })
    return json({ error: 'We couldn’t confirm your payment right now. If you were charged, please contact us with your payment ID.' }, { status: 503 })
  }

  try {
    if (!(await allow('orders-verify', clientIp(request), 30, 600))) return json({ error: 'Too many attempts. Please wait a few minutes.' }, { status: 429 })

    const parsed = bodySchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return badRequest('Missing or invalid payment details.')
    const { razorpay_order_id: razorpayOrderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = parsed.data

    if (!isValidPaymentSignature(razorpayOrderId, paymentId, signature)) {
      log('verify_bad_signature')
      return badRequest('We couldn’t verify this payment.')
    }

    const order = must(
      await db().from('orders').select('id, order_no, public_token, total_paise, currency').eq('razorpay_order_id', razorpayOrderId).maybeSingle(),
      'load order',
    ) as { id: string; order_no: string; public_token: string; total_paise: number; currency: string } | null
    if (!order) return json({ error: 'Order not found.' }, { status: 404 })

    let payment: RazorpayPaymentRef | null = null
    try {
      payment = await fetchPayment(paymentId)
      if (payment.orderId !== razorpayOrderId) {
        log('verify_payment_order_mismatch', { order_no: order.order_no })
        return badRequest('This payment doesn’t belong to this order.')
      }
      if (payment.status === 'authorized') payment = await capturePayment(paymentId, payment.amount, payment.currency)
      if (payment.status !== 'captured') {
        log('verify_not_captured', { order_no: order.order_no, status: payment.status })
        return badRequest(payment.status === 'failed' ? 'This payment failed. Please try again.' : 'This payment hasn’t completed yet.')
      }
    } catch (err) {
      if (!(err instanceof RazorpayError)) throw err
      log('verify_fetch_failed', { order_no: order.order_no, status: err.status, code: err.code })
      // Only an outage falls back to the verified signature; a 4xx (unknown payment, bad capture) is a real answer.
      if (err.status !== 0 && err.status < 500) return badRequest('We couldn’t verify this payment.')
      payment = null // signature verified: fall back to the stored amount
    }

    const result = await markPaid(
      {
        orderId: order.id,
        razorpayOrderId,
        paymentId,
        amountPaise: payment?.amount ?? order.total_paise,
        currency: payment?.currency ?? order.currency,
        method: payment?.method ?? null,
        source: 'verify',
      },
      cfg,
    )
    if (result === 'not_found') return json({ error: 'Order not found.' }, { status: 404 })
    if (result === 'mismatch') {
      return badRequest(`We received your payment but couldn’t match it to order ${order.order_no}. Our team will check it and contact you.`)
    }

    // Invoice PDF + emails. Their failure doesn't undo the payment: the cron job retries.
    const post = await runPostPayment(order.id, cfg).catch(() => 'error' as const)
    log('verify_ok', { order_no: order.order_no, result, post })
    return json({ status: 'paid', orderNo: order.order_no, token: order.public_token })
  } catch (err) {
    log('verify_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'We couldn’t confirm your payment yet. If you were charged, please contact us with your payment ID.' }, { status: 500 })
  }
}
