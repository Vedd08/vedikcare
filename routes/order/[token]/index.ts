import { db, must } from '../../../server/db.js'
import { badRequest, json, lastSegment, log } from '../../../server/http.js'
import { getInvoice } from '../../../server/orders.js'
import { allow, clientIp } from '../../../server/rate-limit.js'
import { stageFor } from '../../../server/shiprocket-orders.js'
import type { OrderRow } from '../../../server/types.js'
import type { OrderStatusView } from '../../../src/shared/order-status.js'

const TOKEN_RE = /^[a-f0-9]{48}$/

const maskEmail = (e: string) => e.replace(/^(.)(.*)(@.*)$/, (_, a: string, b: string, c: string) => a + '•'.repeat(Math.min(b.length, 6)) + c)
/** "OUT FOR DELIVERY" → "Out for delivery". Problem statuses (RTO, lost…) are left to the team to explain. */
const courierWords = (s: string | null) => (s && stageFor(s) !== 'problem' ? s.charAt(0) + s.slice(1).toLowerCase() : null)
const maskMobile = (m: string) => `••••••${m.slice(-4)}`

/**
 * GET /api/order/:token → the customer's order page (/order/:token, linked from every email).
 * The token is the order's unguessable public_token (48 hex chars); requests are rate-limited
 * per IP anyway. Contact details are masked; the invoice downloads via /api/order/:token/invoice.
 *   200 OrderStatusView · 400 malformed token · 404 unknown · 429 too many requests
 */
export async function GET(request: Request) {
  const token = lastSegment(request)
  if (!TOKEN_RE.test(token)) return badRequest('Invalid order link.')
  try {
    if (!(await allow('order-status', clientIp(request), 60, 600))) return json({ error: 'Too many requests. Please wait a few minutes.' }, { status: 429 })

    const o = must(await db().from('orders').select('*').eq('public_token', token).maybeSingle(), 'load order') as OrderRow | null
    if (!o) return json({ error: 'We couldn’t find this order.' }, { status: 404 })

    const inv = o.payment_status === 'created' || o.payment_status === 'failed' || o.payment_status === 'abandoned' ? null : await getInvoice(o.id)

    const view: OrderStatusView = {
      orderNo: o.order_no,
      test: o.is_test,
      createdAt: o.created_at,
      paymentStatus: o.payment_status,
      fulfilmentStatus: o.fulfilment_status,
      paidAt: o.paid_at,
      packedAt: o.packed_at,
      shippedAt: o.shipped_at,
      deliveredAt: o.delivered_at,
      courier: o.courier,
      trackingNo: o.tracking_no,
      trackingUrl: o.tracking_url,
      courierStatus: o.fulfilment_status === 'delivered' ? null : courierWords(o.courier_status),
      courierStatusAt: o.courier_status_at,
      courierEtd: o.fulfilment_status === 'delivered' ? null : o.courier_etd,
      qty: o.qty,
      unitPricePaise: o.unit_price_paise,
      subtotalPaise: o.subtotal_paise,
      discountPaise: o.discount_paise,
      couponCode: o.coupon_code,
      couponDiscountPaise: o.coupon_discount_paise,
      shippingPaise: o.shipping_paise,
      codFeePaise: o.cod_fee_paise,
      totalPaise: o.total_paise,
      refundedPaise: o.refunded_paise,
      paymentMethod: o.payment_method,
      name: o.name,
      address: [o.line1, o.line2, o.landmark, `${o.city}, ${o.state} ${o.pincode}`].filter(Boolean),
      email: maskEmail(o.email),
      mobile: maskMobile(o.mobile),
      gstin: o.gstin,
      businessName: o.business_name,
      invoice: inv ? { number: inv.invoice_no, ready: !!inv.pdf_path, draft: inv.is_draft } : null,
    }
    return json(view)
  } catch (err) {
    log('order_status_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
