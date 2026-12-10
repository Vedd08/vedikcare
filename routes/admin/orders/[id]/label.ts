import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { json, pathSegment } from '../../../../server/http.js'
import { getOrder } from '../../../../server/orders.js'
import { COURIER_NAME, shadowfaxLabel } from '../../../../server/shadowfax.js'

/** POST /api/admin/orders/:id/label — the printable Shadowfax shipping label (PDF link) → { url }. */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const order = await getOrder(pathSegment(request, 3))
  if (!order) return json({ error: 'Order not found' }, { status: 404 })
  if (order.courier !== COURIER_NAME || !order.tracking_no) return json({ error: 'The order is not booked with Shadowfax yet' }, { status: 409 })
  try {
    return json({ url: await shadowfaxLabel(order.tracking_no) })
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Shadowfax did not make the label' }, { status: 502 })
  }
}
