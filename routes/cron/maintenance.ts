import { db, must } from '../../server/db.js'
import { json, log } from '../../server/http.js'
import { runPostPayment } from '../../server/orders.js'

/**
 * GET /api/cron/maintenance — Vercel Cron, once a day at 03:00 IST (vercel.json; the Hobby plan allows
 * daily jobs only — on Pro it can go back to every 10 minutes).
 * Between runs, the admin pages mark stale unpaid orders Abandoned themselves (server/admin-orders.ts).
 *  1. unpaid orders older than 30 min → Abandoned (no emails are sent to them)
 *  2. retry post-payment steps (invoice PDF, emails) that failed or never ran
 *  3. purge old rate-limit rows
 * Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'Unauthorized' }, { status: 401 })

  const abandoned = must(await db().rpc('abandon_stale_orders', { p_minutes: 30 }), 'abandon') as number

  const twoMinutesAgo = new Date(Date.now() - 2 * 60_000).toISOString()
  const pending = must(
    await db()
      .from('orders')
      .select('id')
      .eq('payment_status', 'paid')
      .or('invoice_pdf_at.is.null,customer_email_at.is.null,admin_email_at.is.null')
      .lt('paid_at', twoMinutesAgo)
      .lt('post_payment_attempts', 10)
      .limit(20),
    'pending post-payment',
  ) as { id: string }[]
  const results: Record<string, number> = {}
  for (const o of pending) {
    const r = await runPostPayment(o.id)
    results[r] = (results[r] ?? 0) + 1
  }

  const purged = must(await db().rpc('purge_rate_limits', { p_older_than_hours: 24 }), 'purge') as number
  log('cron_maintenance', { abandoned, retried: pending.length, purged, ...results })
  return json({ abandoned, retried: pending.length, results, purged })
}
