import { isResponse, requireAdmin } from '../../server/admin-auth'
import { loadDashboard } from '../../server/admin-dashboard'
import { abandonStaleOrders } from '../../server/admin-orders'
import { json } from '../../server/http'
import { DASHBOARD_RANGES, type DashboardRange } from '../../src/shared/dashboard'

/** GET /api/admin/dashboard?days=7|30|90 → DashboardData (default 30 days) */
export async function GET(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const n = Number(new URL(request.url).searchParams.get('days'))
  const days = ((DASHBOARD_RANGES as readonly number[]).includes(n) ? n : 30) as DashboardRange
  await abandonStaleOrders()
  return json(await loadDashboard(days))
}
