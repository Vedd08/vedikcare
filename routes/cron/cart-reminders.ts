import { sendDueReminders } from '../../server/cart-reminders.js'
import { json, log } from '../../server/http.js'

/**
 * GET /api/cron/cart-reminders — Vercel Schedule "cart-reminders" (vercel.json): hourly, 09:00–20:00 IST.
 * Sends the WhatsApp cart reminders that are due (server/cart-reminders.ts); outside 09:00–21:00 IST
 * it sends nothing. Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'Unauthorized' }, { status: 401 })
  try {
    return json(await sendDueReminders())
  } catch (err) {
    log('cart_reminders_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'failed' }, { status: 500 })
  }
}
