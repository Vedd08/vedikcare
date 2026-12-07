import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { json, pathSegment } from '../../../../server/http.js'
import { resendInvoice } from '../../../../server/orders.js'

/** POST /api/admin/orders/:id/resend — email the GST invoice to the customer again */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const result = await resendInvoice(pathSegment(request, 3), admin.email)
  if (result === 'not_found') return json({ error: 'Order not found' }, { status: 404 })
  if (result === 'no_invoice') return json({ error: 'This order has no invoice (it is not paid)' }, { status: 409 })
  return json({ ok: true })
}
