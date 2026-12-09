import { createHash, timingSafeEqual } from 'node:crypto'
import { applyCourierEvent } from '../../server/courier-events.js'
import { json, log } from '../../server/http.js'
import { parseCourierEvent } from '../../server/shiprocket-orders.js'

/** Constant-time comparison of two strings of any length. */
const sameSecret = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())

/**
 * POST /api/courier/webhook — Shiprocket's tracking webhook (Shiprocket → Settings → API → Webhooks).
 * The path avoids the words Shiprocket refuses in webhook URLs ("shiprocket", "sr", "kr").
 *
 * Shiprocket sends the security token as `x-api-key`; it must equal SHIPROCKET_WEBHOOK_TOKEN.
 *   200 always for an accepted request, including events we ignore (Shiprocket expects only 200)
 *   401 wrong token · 404 webhook not configured · 500 our database failed (Shiprocket may retry)
 */
export async function POST(request: Request) {
  const token = process.env.SHIPROCKET_WEBHOOK_TOKEN?.trim()
  if (!token) return json({ error: 'Not configured' }, { status: 404 })
  if (!sameSecret(request.headers.get('x-api-key')?.trim() ?? '', token)) return json({ error: 'Unauthorized' }, { status: 401 })

  const event = parseCourierEvent(await request.json().catch(() => null))
  if (!event) return json({ ok: true, ignored: 'no status' })
  try {
    return json({ ok: true, result: await applyCourierEvent(event) })
  } catch (err) {
    log('courier_webhook_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Could not record the update' }, { status: 500 })
  }
}
