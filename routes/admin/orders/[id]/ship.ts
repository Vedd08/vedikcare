import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { loadConfig } from '../../../../server/config.js'
import { json, pathSegment } from '../../../../server/http.js'
import { getInvoice, getOrder } from '../../../../server/orders.js'
import { bookShadowfax, shadowfaxConfig } from '../../../../server/shadowfax.js'
import { shipOrder } from '../../../../server/shiprocket-ship.js'

/**
 * POST /api/admin/orders/:id/ship — book the courier and pickup from the admin: with Shadowfax, create
 * the shipment (any paid order, test orders too); with Shiprocket, its "Ship Now" for an order already
 * in Shiprocket. 502 carries the partner's reason.
 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const order = await getOrder(pathSegment(request, 3))
  if (!order) return json({ error: 'Order not found' }, { status: 404 })
  try {
    if (shadowfaxConfig()) {
      const r = await bookShadowfax(order, await getInvoice(order.id), loadConfig(), 'admin', admin.email)
      if (r === 'not_ready') return json({ error: 'Only paid orders without a courier yet, not yet packed, can be booked' }, { status: 409 })
      return json({ ok: true })
    }
    const result = await shipOrder(order, loadConfig(), 'admin', admin.email)
    if (result === 'off') return json({ error: 'Shiprocket is not connected (set the SHIPROCKET_* variables)' }, { status: 409 })
    if (result === 'not_ready') return json({ error: 'Only paid orders that are in Shiprocket and not yet packed can be booked' }, { status: 409 })
    return json({ ok: true })
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'The courier was not booked' }, { status: 502 })
  }
}
