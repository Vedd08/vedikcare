import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { loadConfig } from '../../../../server/config.js'
import { json, pathSegment } from '../../../../server/http.js'
import { getInvoice, getOrder } from '../../../../server/orders.js'
import { bookShadowfax } from '../../../../server/shadowfax.js'

/**
 * POST /api/admin/orders/:id/ship — book the Shadowfax courier and pickup from the admin (any paid
 * order not booked yet, test orders too). 409 Shadowfax not connected / order not ready · 502 Shadowfax's reason.
 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const order = await getOrder(pathSegment(request, 3))
  if (!order) return json({ error: 'Order not found' }, { status: 404 })
  try {
    const r = await bookShadowfax(order, await getInvoice(order.id), loadConfig(), 'admin', admin.email)
    if (r === 'off') return json({ error: 'Shadowfax is not connected (set the SHADOWFAX_* variables)' }, { status: 409 })
    if (r === 'not_ready') return json({ error: 'Only paid orders without a courier yet, not yet packed, can be booked' }, { status: 409 })
    return json({ ok: true })
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'The courier was not booked' }, { status: 502 })
  }
}
