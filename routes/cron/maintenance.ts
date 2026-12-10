import { loadConfig } from '../../server/config.js'
import { db, must } from '../../server/db.js'
import { json, log } from '../../server/http.js'
import { getInvoice, runPostPayment } from '../../server/orders.js'
import { autoBookDue, autoBookShadowfax, shadowfaxConfig } from '../../server/shadowfax.js'
import { shiprocketConfig } from '../../server/shiprocket.js'
import { autoShip } from '../../server/shiprocket-ship.js'
import type { OrderRow } from '../../server/types.js'

/**
 * GET /api/cron/maintenance — Vercel Cron, once a day at 03:00 IST (vercel.json; the Hobby plan allows
 * daily jobs only — on Pro it can go back to every 10 minutes).
 * Between runs, the admin pages mark stale unpaid orders Abandoned themselves (server/admin-orders.ts).
 *  1. unpaid orders older than 30 min → Abandoned (no emails are sent to them)
 *  2. retry post-payment steps (invoice PDF, emails, Shiprocket order) that failed or never ran
 *  3. book the courier + pickup for recent orders still waiting for it (Shadowfax, or Shiprocket with
 *     SHIPROCKET_AUTO_SHIP)
 *  4. purge old rate-limit rows
 * Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'Unauthorized' }, { status: 401 })

  const abandoned = must(await db().rpc('abandon_stale_orders', { p_minutes: 30 }), 'abandon') as number

  const twoMinutesAgo = new Date(Date.now() - 2 * 60_000).toISOString()
  // Recent orders not yet in Shiprocket (runPostPayment applies the full rule: autoSendDue).
  const sr = shiprocketConfig()
  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 3600_000).toISOString()
  const notInShiprocket = (since: 'paid_at' | 'created_at') =>
    sr && sr.sendOrders !== 'off' ? `,and(shiprocket_at.is.null,${since}.gt."${threeDaysAgo}"${sr.sendOrders === 'live' ? ',is_test.is.false' : ''})` : ''
  // Paid orders count from payment; cash-on-delivery orders (no paid_at yet) from when they were placed.
  const due = async (status: 'paid' | 'cod', since: 'paid_at' | 'created_at') =>
    must(
      await db()
        .from('orders')
        .select('id')
        .eq('payment_status', status)
        .or(`invoice_pdf_at.is.null,customer_email_at.is.null,admin_email_at.is.null${notInShiprocket(since)}`)
        .lt(since, twoMinutesAgo)
        .lt('post_payment_attempts', 10)
        .limit(20),
      'pending post-payment',
    ) as { id: string }[]
  const pending = [...(await due('paid', 'paid_at')), ...(await due('cod', 'created_at'))]
  const results: Record<string, number> = {}
  for (const o of pending) {
    const r = await runPostPayment(o.id)
    results[r] = (results[r] ?? 0) + 1
  }

  const shipped: Record<string, number> = {}
  const sfx = shadowfaxConfig()
  if (sfx) {
    const waiting = must(
      await db()
        .from('orders')
        .select('*')
        .in('payment_status', ['paid', 'cod'])
        .eq('fulfilment_status', 'new')
        .is('tracking_no', null)
        .gt('created_at', threeDaysAgo)
        .lt('created_at', twoMinutesAgo)
        .limit(20),
      'orders to book',
    ) as OrderRow[]
    for (const o of waiting.filter((x) => autoBookDue(x, sfx))) {
      const r = await autoBookShadowfax(o, await getInvoice(o.id), loadConfig())
      shipped[r] = (shipped[r] ?? 0) + 1
    }
  } else if (sr?.autoShip) {
    const waiting = must(
      await db()
        .from('orders')
        .select('*')
        .in('payment_status', ['paid', 'cod'])
        .eq('fulfilment_status', 'new')
        .not('shiprocket_shipment_id', 'is', null)
        .gt('shiprocket_at', threeDaysAgo)
        .lt('shiprocket_at', twoMinutesAgo)
        .limit(20),
      'orders to ship',
    ) as OrderRow[]
    for (const o of waiting) {
      const r = await autoShip(o)
      shipped[r] = (shipped[r] ?? 0) + 1
    }
  }

  const purged = must(await db().rpc('purge_rate_limits', { p_older_than_hours: 24 }), 'purge') as number
  log('cron_maintenance', { abandoned, retried: pending.length, purged, ...results, ...Object.fromEntries(Object.entries(shipped).map(([k, v]) => [`ship_${k}`, v])) })
  return json({ abandoned, retried: pending.length, results, shipped, purged })
}
