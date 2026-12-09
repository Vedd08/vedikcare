import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { loadConfig } from '../../../../server/config.js'
import { json, pathSegment } from '../../../../server/http.js'
import { getOrder } from '../../../../server/orders.js'
import { shipOrder } from '../../../../server/shiprocket-ship.js'

/**
 * POST /api/admin/orders/:id/ship — Shiprocket's "Ship Now" from the admin: assign the courier and
 * schedule the pickup for an order already in Shiprocket. 502 carries Shiprocket's reason.
 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const order = await getOrder(pathSegment(request, 3))
  if (!order) return json({ error: 'Order not found' }, { status: 404 })
  try {
    const result = await shipOrder(order, loadConfig(), 'admin', admin.email)
    if (result === 'off') return json({ error: 'Shiprocket is not connected (set the SHIPROCKET_* variables)' }, { status: 409 })
    if (result === 'not_ready') return json({ error: 'Only paid orders that are in Shiprocket and not yet packed can be booked' }, { status: 409 })
    return json({ ok: true })
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Shiprocket did not book the courier' }, { status: 502 })
  }
}
