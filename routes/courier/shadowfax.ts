import { createHash, timingSafeEqual } from 'node:crypto'
import { applyCourierEvent } from '../../server/courier-events.js'
import { json, log } from '../../server/http.js'
import { parseShadowfaxEvent } from '../../server/shadowfax.js'

/** Constant-time comparison of two strings of any length. */
const sameSecret = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())

/**
 * POST /api/courier/shadowfax — Shadowfax's tracking webhook (Shadowfax 360 → webhook / callback
 * settings, forward orders). Shadowfax sends the Authorization header configured there; it must equal
 * SHADOWFAX_WEBHOOK_TOKEN (with or without a "Token " / "Bearer " prefix).
 *   200 for an accepted request, including events we ignore · 401 wrong token
 *   404 webhook not configured · 500 our database failed
 */
export async function POST(request: Request) {
  const token = process.env.SHADOWFAX_WEBHOOK_TOKEN?.trim()
  if (!token) return json({ error: 'Not configured' }, { status: 404 })
  const sent = (request.headers.get('authorization') ?? '').trim().replace(/^(token|bearer)\s+/i, '')
  if (!sameSecret(sent, token.replace(/^(token|bearer)\s+/i, ''))) return json({ error: 'Unauthorized' }, { status: 401 })

  const event = parseShadowfaxEvent(await request.json().catch(() => null))
  if (!event) return json({ ok: true, ignored: 'no status' })
  try {
    return json({ ok: true, result: await applyCourierEvent(event) })
  } catch (err) {
    log('shadowfax_webhook_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Could not record the update' }, { status: 500 })
  }
}
