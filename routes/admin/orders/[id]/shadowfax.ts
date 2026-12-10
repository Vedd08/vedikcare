import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { loadConfig } from '../../../../server/config.js'
import { json, pathSegment } from '../../../../server/http.js'
import { getOrder } from '../../../../server/orders.js'
import { COURIER_NAME, syncTracked, trackShadowfax } from '../../../../server/shadowfax.js'

/**
 * POST /api/admin/orders/:id/shadowfax — the shipment as Shadowfax reports it now (Shadowfax order id,
 * AWB, status, rider, scan history), and the order brought up to date from it (like the webhook).
 *   200 { tracked, result } · 409 not booked with Shadowfax · 502 Shadowfax's reason
 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const order = await getOrder(pathSegment(request, 3))
  if (!order) return json({ error: 'Order not found' }, { status: 404 })
  if (order.courier !== COURIER_NAME || !order.tracking_no) return json({ error: 'The order is not booked with Shadowfax yet' }, { status: 409 })
  try {
    const tracked = await trackShadowfax(order.tracking_no)
    const result = await syncTracked(tracked, loadConfig())
    return json({ tracked, result })
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Shadowfax did not answer' }, { status: 502 })
  }
}
