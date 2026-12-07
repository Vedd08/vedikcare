import { db, must } from '../../../server/db.js'
import { badRequest, json, log, pathSegment } from '../../../server/http.js'
import { getInvoice, invoiceSignedUrl } from '../../../server/orders.js'
import { allow, clientIp } from '../../../server/rate-limit.js'

/**
 * GET /api/order/:token/invoice → 302 to a fresh 5-minute signed URL for the invoice PDF,
 * so the link on the order page never goes stale. 404 until the order is paid and the PDF exists.
 */
export async function GET(request: Request) {
  const token = pathSegment(request, 2)
  if (!/^[a-f0-9]{48}$/.test(token)) return badRequest('Invalid order link.')
  try {
    if (!(await allow('order-invoice', clientIp(request), 30, 600))) return json({ error: 'Too many requests. Please wait a few minutes.' }, { status: 429 })
    const o = must(await db().from('orders').select('id').eq('public_token', token).maybeSingle(), 'load order') as { id: string } | null
    const inv = o ? await getInvoice(o.id) : null
    const url = inv?.pdf_path ? await invoiceSignedUrl(inv, 300) : null
    if (!url) return json({ error: 'The invoice isn’t available yet.' }, { status: 404 })
    return new Response(null, { status: 302, headers: { location: url, 'cache-control': 'no-store' } })
  } catch (err) {
    log('order_invoice_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
