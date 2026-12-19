import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { json, pathSegment } from '../../../../server/http.js'
import { getOrder } from '../../../../server/orders.js'
import { COURIER_NAME, shadowfaxLabelPdf } from '../../../../server/shadowfax.js'

/** POST /api/admin/orders/:id/label — the printable Shadowfax shipping label → the PDF. */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const order = await getOrder(pathSegment(request, 3))
  if (!order) return json({ error: 'Order not found' }, { status: 404 })
  if (order.courier !== COURIER_NAME || !order.tracking_no) return json({ error: 'The order is not booked with Shadowfax yet' }, { status: 409 })
  try {
    return new Response(await shadowfaxLabelPdf(order.tracking_no), {
      headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="label-${order.order_no}.pdf"`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
    })
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Shadowfax did not make the label' }, { status: 502 })
  }
}
