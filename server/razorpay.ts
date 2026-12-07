/**
 * Razorpay (server only — the key secret never leaves the server). Keys come from
 * RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET; loadConfig() refuses a test key in live mode and
 * a live key in test mode.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import Razorpay from 'razorpay'

let client: Razorpay | null = null

export function razorpayKeys() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim()
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim()
  if (!keyId || !keySecret) throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set')
  return { keyId, keySecret }
}

function razorpay(): Razorpay {
  if (client) return client
  const { keyId, keySecret } = razorpayKeys()
  client = new Razorpay({ key_id: keyId, key_secret: keySecret })
  return client
}

/** A Razorpay API failure: `status` is Razorpay's HTTP status (0 = network error). */
export class RazorpayError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

/** The SDK rejects with { statusCode, error } for API errors and a plain Error for network ones. */
function wrap(err: unknown): never {
  if (err && typeof err === 'object' && 'statusCode' in err) {
    const e = err as { statusCode: number | string; error?: { code?: string; description?: string } }
    throw new RazorpayError(Number(e.statusCode) || 0, e.error?.code ?? 'UNKNOWN', e.error?.description ?? 'Razorpay error')
  }
  throw new RazorpayError(0, 'NETWORK', err instanceof Error ? err.message : 'Razorpay unreachable')
}

export type RazorpayOrderRef = { id: string; amount: number; currency: string }

/** POST /v1/orders. receipt = our order number; notes carry our order id (no PII). */
export async function createRazorpayOrder(input: { amountPaise: number; currency: string; receipt: string; orderId: string }): Promise<RazorpayOrderRef> {
  if (!Number.isInteger(input.amountPaise) || input.amountPaise < 100) throw new Error('Razorpay amount must be at least 100 paise')
  const order = await razorpay()
    .orders.create({ amount: input.amountPaise, currency: input.currency, receipt: input.receipt, notes: { order_id: input.orderId } })
    .catch(wrap)
  return { id: order.id, amount: Number(order.amount), currency: order.currency }
}

export type RazorpayPaymentRef = { id: string; orderId: string | null; status: string; amount: number; currency: string; method: string | null }

const toRef = (p: { id: string; order_id?: string | null; status: string; amount: number | string; currency: string; method?: string | null }): RazorpayPaymentRef => ({
  id: p.id,
  orderId: p.order_id ?? null,
  status: p.status,
  amount: Number(p.amount),
  currency: p.currency,
  method: p.method ?? null,
})

export async function fetchPayment(paymentId: string): Promise<RazorpayPaymentRef> {
  return toRef(await razorpay().payments.fetch(paymentId).catch(wrap))
}

/** Capture an authorized payment (only needed if auto-capture is off in the dashboard). */
export async function capturePayment(paymentId: string, amountPaise: number, currency: string): Promise<RazorpayPaymentRef> {
  return toRef(await razorpay().payments.capture(paymentId, amountPaise, currency).catch(wrap))
}

/**
 * Checkout's success callback signature: HMAC-SHA256(order_id + "|" + payment_id, key secret),
 * hex. Compared in constant time.
 */
export function isValidPaymentSignature(razorpayOrderId: string, paymentId: string, signature: string, keySecret = razorpayKeys().keySecret) {
  return safeEqualHex(createHmac('sha256', keySecret).update(`${razorpayOrderId}|${paymentId}`).digest('hex'), signature)
}

/**
 * Webhook signature (x-razorpay-signature): HMAC-SHA256 of the raw request body with the
 * webhook secret chosen in Dashboard → Webhooks (not the API key secret). Hex, constant time.
 */
export function isValidWebhookSignature(rawBody: string, signature: string, webhookSecret: string) {
  return safeEqualHex(createHmac('sha256', webhookSecret).update(rawBody).digest('hex'), signature)
}

function safeEqualHex(expected: string, given: string) {
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(given, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}
