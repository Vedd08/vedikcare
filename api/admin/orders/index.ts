import { isResponse, requireAdmin } from '../../../server/admin-auth'
import { abandonStaleOrders, listOrders, parseListParams, todayStats } from '../../../server/admin-orders'
import { json } from '../../../server/http'

/** GET /api/admin/orders?tab=&chip=&q=&from=&to=&page= → rows, counts, today's stats */
export async function GET(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const params = parseListParams(new URL(request.url))
  await abandonStaleOrders()
  const [list, stats] = await Promise.all([listOrders(params), todayStats()])
  return json({ ...list, stats, whatsappEnabled: process.env.WHATSAPP_ENABLED === 'true' })
}
