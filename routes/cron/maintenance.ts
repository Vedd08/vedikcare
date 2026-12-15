import { purgeOldLeads } from '../../server/cart-reminders.js'
import { loadConfig } from '../../server/config.js'
import { db, must } from '../../server/db.js'
import { json, log } from '../../server/http.js'
import { getInvoice, runPostPayment } from '../../server/orders.js'
import { autoBookDue, autoBookShadowfax, shadowfaxConfig, syncOpenShipments } from '../../server/shadowfax.js'
import type { OrderRow } from '../../server/types.js'

/**
 * GET /api/cron/maintenance — Vercel Cron, once a day at 03:00 IST (vercel.json; the Hobby plan allows
 * daily jobs only — on Pro it can go back to every 10 minutes).
 * Between runs, the admin pages mark stale unpaid orders Abandoned themselves (server/admin-orders.ts).
 *  1. unpaid orders older than 30 min → Abandoned (no emails are sent to them)
 *  2. retry post-payment steps (invoice PDF, emails) that failed or never ran
 *  3. book the Shadowfax courier + pickup for recent orders still waiting for it
 *  4. pull the latest status of open Shadowfax shipments (in case a webhook call was missed)
 *  5. purge old rate-limit rows
 *  6. delete orders that were never paid, 90 days after they were placed (privacy notice, DPDP Act)
 *  7. delete WhatsApp cart reminders (numbers) 30 days after the cart was saved (privacy notice)
 * Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'Unauthorized' }, { status: 401 })

  const abandoned = must(await db().rpc('abandon_stale_orders', { p_minutes: 30 }), 'abandon') as number

  const twoMinutesAgo = new Date(Date.now() - 2 * 60_000).toISOString()
  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 3600_000).toISOString()
  // Paid orders count from payment; cash-on-delivery orders (no paid_at yet) from when they were placed.
  const due = async (status: 'paid' | 'cod', since: 'paid_at' | 'created_at') =>
    must(
      await db()
        .from('orders')
        .select('id')
        .eq('payment_status', status)
        .or('invoice_pdf_at.is.null,customer_email_at.is.null,admin_email_at.is.null')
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
  }

  // Never fails the cron: a Shadowfax outage just waits for the next run.
  const synced = sfx
    ? await syncOpenShipments(loadConfig(), { cfg: sfx }).catch((err) => {
        log('shadowfax_sync_failed', { message: err instanceof Error ? err.message.slice(0, 160) : 'error' })
        return null
      })
    : null

  const purged = must(await db().rpc('purge_rate_limits', { p_older_than_hours: 24 }), 'purge') as number
  const erased = await purgeUnpaidOrders().catch((err) => {
    log('unpaid_purge_failed', { message: err instanceof Error ? err.message.slice(0, 160) : 'error' })
    return null
  })
  const leads = await purgeOldLeads().catch((err) => {
    log('cart_lead_purge_failed', { message: err instanceof Error ? err.message.slice(0, 160) : 'error' })
    return null
  })
  log('cron_maintenance', { abandoned, retried: pending.length, purged, erased: erased ?? -1, leads: leads ?? -1, ...results, ...Object.fromEntries(Object.entries(shipped).map(([k, v]) => [`ship_${k}`, v])) })
  return json({ abandoned, retried: pending.length, results, shipped, synced, purged, erased, leads })
}

export const UNPAID_RETENTION_DAYS = 90

/**
 * Orders that were never paid keep a customer's name, phone and address for no reason once the
 * customer has gone: the privacy notice promises they are deleted after 90 days. Only orders with no
 * payment and no invoice qualify (an invoice is a tax record and is kept; its foreign key would
 * refuse the delete anyway). Their order_events and refunds rows go with them (on delete cascade).
 */
export async function purgeUnpaidOrders(now = Date.now()): Promise<number> {
  const cutoff = new Date(now - UNPAID_RETENTION_DAYS * 24 * 3600_000).toISOString()
  const gone = must(
    await db()
      .from('orders')
      .delete()
      .in('payment_status', ['abandoned', 'failed', 'created'])
      .is('paid_at', null)
      .is('invoice_pdf_at', null)
      .lt('created_at', cutoff)
      .select('id'),
    'purge unpaid orders',
  ) as { id: string }[]
  return gone.length
}
