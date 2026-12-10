import { isResponse, requireAdmin } from '../../../server/admin-auth.js'
import { loadConfig } from '../../../server/config.js'
import { json } from '../../../server/http.js'
import { shadowfaxConfig, syncOpenShipments } from '../../../server/shadowfax.js'

/**
 * POST /api/admin/shadowfax/sync — pull the latest status of every open Shadowfax shipment and update
 * the orders (the daily cron does the same).
 *   200 { checked, updated, missing } · 409 Shadowfax not connected · 502 Shadowfax's reason
 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  if (!shadowfaxConfig()) return json({ error: 'Shadowfax is not connected (set the SHADOWFAX_* variables)' }, { status: 409 })
  try {
    return json(await syncOpenShipments(loadConfig()))
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Shadowfax did not answer' }, { status: 502 })
  }
}
