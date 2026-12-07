import { isResponse, requireAdmin } from '../../server/admin-auth.js'
import { loadDashboard } from '../../server/admin-dashboard.js'
import { abandonStaleOrders } from '../../server/admin-orders.js'
import { json } from '../../server/http.js'
import { DASHBOARD_RANGES, type DashboardRange } from '../../src/shared/dashboard.js'

/** GET /api/admin/dashboard?days=7|30|90 → DashboardData (default 30 days) */
export async function GET(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const n = Number(new URL(request.url).searchParams.get('days'))
  const days = ((DASHBOARD_RANGES as readonly number[]).includes(n) ? n : 30) as DashboardRange
  await abandonStaleOrders()
  return json(await loadDashboard(days))
}
