import { isResponse, requireAdmin } from '../../server/admin-auth.js'
import { exportCsv, parseListParams } from '../../server/admin-orders.js'
import { log } from '../../server/http.js'

/** GET /api/admin/export?(same filters as the list) → CSV download (max 5,000 rows) */
export async function GET(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const csv = await exportCsv(parseListParams(new URL(request.url)))
  log('admin_export', { by_domain: admin.email.split('@')[1] })
  const stamp = new Date().toISOString().slice(0, 10)
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="vedikcare-orders-${stamp}.csv"`,
      'cache-control': 'no-store',
    },
  })
}
