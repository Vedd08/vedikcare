import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { json, pathSegment } from '../../../../server/http.js'
import { getOrder } from '../../../../server/orders.js'
import { COURIER_NAME, shadowfaxLabel } from '../../../../server/shadowfax.js'
import { shippingLabel } from '../../../../server/shiprocket-ship.js'

/** POST /api/admin/orders/:id/label — the printable shipping label (Shadowfax's or Shiprocket's PDF link) → { url }. */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const order = await getOrder(pathSegment(request, 3))
  if (!order) return json({ error: 'Order not found' }, { status: 404 })
  if (order.courier === COURIER_NAME && order.tracking_no) {
    try {
      return json({ url: await shadowfaxLabel(order.tracking_no) })
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : 'Shadowfax did not make the label' }, { status: 502 })
    }
  }
  if (!order.shiprocket_shipment_id || !order.tracking_no) return json({ error: 'The courier is not booked yet' }, { status: 409 })
  try {
    return json({ url: await shippingLabel(order.shiprocket_shipment_id) })
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Shiprocket did not make the label' }, { status: 502 })
  }
}
