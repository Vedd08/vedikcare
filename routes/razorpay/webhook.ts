import { createHash } from 'node:crypto'
import { loadConfig } from '../../server/config.js'
import { db, must } from '../../server/db.js'
import { json, log } from '../../server/http.js'
import { markFailed, markPaid, recordRefund, runPostPayment } from '../../server/orders.js'
import { capturePayment, isValidWebhookSignature, RazorpayError } from '../../server/razorpay.js'

type PaymentEntity = { id: string; order_id: string | null; amount: number; currency: string; status: string; method?: string | null; error_code?: string | null }
type RefundEntity = { id: string; payment_id: string; amount: number; status: string }
type WebhookBody = {
  event: string
  payload: { payment?: { entity: PaymentEntity }; order?: { entity: { id: string } }; refund?: { entity: RefundEntity } }
}

const HANDLED = new Set(['payment.authorized', 'payment.captured', 'order.paid', 'payment.failed', 'refund.created', 'refund.processed', 'refund.failed'])

/**
 * POST /api/razorpay/webhook — Razorpay → us, independent of the customer's browser, so a
 * payment still counts if the customer closes the window before /api/orders/verify runs.
 * Subscribe in Dashboard → Webhooks to: payment.authorized, payment.captured, order.paid,
 * payment.failed, refund.created, refund.processed, refund.failed.
 *
 * 1. x-razorpay-signature = HMAC-SHA256(raw body, RAZORPAY_WEBHOOK_SECRET), else 400.
 * 2. x-razorpay-event-id makes each event run once (begin/finish_webhook_event); a failed run
 *    returns 500 so Razorpay retries it.
 * 3. The same database rules as /verify: mark_order_paid checks order + amount + currency and
 *    never downgrades a paid order; mark_order_failed ignores paid orders; record_refund keeps totals.
 * Orders we don't know (another site on the same account) are acknowledged and ignored.
 */
export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim()
  if (!secret) {
    log('webhook_no_secret')
    return json({ error: 'Webhook not configured' }, { status: 503 }) // Razorpay retries
  }

  const raw = await request.text()
  const signature = request.headers.get('x-razorpay-signature') ?? ''
  if (!/^[a-f0-9]{64}$/.test(signature) || !isValidWebhookSignature(raw, signature, secret)) {
    log('webhook_bad_signature')
    return json({ error: 'Invalid signature' }, { status: 400 })
  }

  let body: WebhookBody
  try {
    body = JSON.parse(raw) as WebhookBody
  } catch {
    return json({ error: 'Invalid JSON' }, { status: 400 })
  }
  const type = body.event
  if (!HANDLED.has(type)) return json({ ok: true, ignored: type })

  const payment = body.payload.payment?.entity
  const refund = body.payload.refund?.entity
  const razorpayOrderId = payment?.order_id ?? body.payload.order?.entity.id ?? null
  const paymentId = payment?.id ?? refund?.payment_id ?? null
  const eventId = request.headers.get('x-razorpay-event-id') || `sha256:${createHash('sha256').update(raw).digest('hex')}`

  let claimed: boolean
  try {
    claimed = must(
      await db().rpc('begin_webhook_event', { p_event_id: eventId, p_type: type, p_order_ref: razorpayOrderId, p_payment_ref: paymentId }),
      'begin_webhook_event',
    ) as boolean
  } catch (err) {
    log('webhook_error', { type, message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Temporary error' }, { status: 500 })
  }
  if (!claimed) return json({ ok: true, duplicate: true })

  try {
    const result = await handle(type, payment, refund, razorpayOrderId, paymentId)
    await db().rpc('finish_webhook_event', { p_event_id: eventId, p_error: null })
    log('webhook_ok', { type, result })
    return json({ ok: true, result })
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 300) : 'unknown error'
    await db()
      .rpc('finish_webhook_event', { p_event_id: eventId, p_error: message })
      .then(
        () => {},
        () => {},
      )
    log('webhook_error', { type, message })
    return json({ error: 'Processing failed' }, { status: 500 }) // Razorpay retries
  }
}

async function findOrder(razorpayOrderId: string | null, paymentId: string | null) {
  if (razorpayOrderId) {
    const byOrder = must(await db().from('orders').select('id, order_no').eq('razorpay_order_id', razorpayOrderId).maybeSingle(), 'find order')
    if (byOrder) return byOrder as { id: string; order_no: string }
  }
  if (paymentId) {
    const byPayment = must(await db().from('orders').select('id, order_no').eq('razorpay_payment_id', paymentId).maybeSingle(), 'find order by payment')
    if (byPayment) return byPayment as { id: string; order_no: string }
  }
  return null
}

async function handle(type: string, payment: PaymentEntity | undefined, refund: RefundEntity | undefined, razorpayOrderId: string | null, paymentId: string | null) {
  const order = await findOrder(razorpayOrderId, paymentId)
  if (!order) return 'unknown_order'

  if (type.startsWith('refund.')) {
    if (!refund) return 'no_refund_entity'
    return recordRefund(order.id, refund.id, refund.payment_id, refund.amount, refund.status, 'webhook')
  }
  if (!payment || !razorpayOrderId) return 'no_payment_entity'

  if (type === 'payment.failed') return markFailed(order.id, payment.id, payment.error_code ?? null, 'webhook')

  let captured = payment
  if (type === 'payment.authorized') {
    // Only reached if auto-capture is off in the dashboard: capture it, as /verify does.
    if (payment.status !== 'authorized') return 'not_authorized'
    try {
      const c = await capturePayment(payment.id, payment.amount, payment.currency)
      captured = { ...payment, status: c.status, amount: c.amount, currency: c.currency }
    } catch (err) {
      // Already captured (by /verify or auto-capture): payment.captured will follow / has run.
      if (err instanceof RazorpayError && err.status === 400) return 'capture_skipped'
      throw err
    }
  }
  if (captured.status !== 'captured') return `status_${captured.status}`

  const cfg = loadConfig()
  const result = await markPaid(
    {
      orderId: order.id,
      razorpayOrderId,
      paymentId: captured.id,
      amountPaise: Number(captured.amount),
      currency: captured.currency,
      method: captured.method ?? null,
      source: 'webhook',
    },
    cfg,
  )
  if (result === 'paid' || result === 'already_paid') await runPostPayment(order.id, cfg)
  return result
}
