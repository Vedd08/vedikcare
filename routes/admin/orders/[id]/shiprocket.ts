import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { loadConfig } from '../../../../server/config.js'
import { json, pathSegment } from '../../../../server/http.js'
import { getInvoice, getOrder } from '../../../../server/orders.js'
import { sendOrderToShiprocket } from '../../../../server/shiprocket-orders.js'
import { autoShip } from '../../../../server/shiprocket-ship.js'

/**
 * POST /api/admin/orders/:id/shiprocket — create the order in Shiprocket now (if the automatic
 * step failed, or for an older / test order). 502 carries Shiprocket's reason.
 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const order = await getOrder(pathSegment(request, 3))
  if (!order) return json({ error: 'Order not found' }, { status: 404 })
  try {
    const cfg = loadConfig()
    const result = await sendOrderToShiprocket(order, await getInvoice(order.id), cfg, 'admin', admin.email)
    if (result === 'off') return json({ error: 'Shiprocket is not connected (set the SHIPROCKET_* variables)' }, { status: 409 })
    if (result === 'not_paid') return json({ error: 'Only paid orders can be shipped' }, { status: 409 })
    // With SHIPROCKET_AUTO_SHIP, book the courier + pickup straight away too (a refusal shows on the order).
    const shipped = result === 'sent' ? await autoShip((await getOrder(order.id))!, cfg) : 'skipped'
    return json({ ok: true, alreadySent: result === 'already_sent', shipped })
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Shiprocket did not accept the order' }, { status: 502 })
  }
}
