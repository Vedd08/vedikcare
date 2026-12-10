/**
 * Apply one courier tracking event (Shiprocket or Shadowfax) to our order: record the courier status, move the order
 * forward (Packed → Shipped → Delivered) and email the customer, or alert the admin on a problem.
 */
import { loadConfig, type Config } from './config.js'
import { db, must } from './db.js'
import { adminCourierProblem } from './emails.js'
import { log } from './http.js'
import { sendMail } from './mail.js'
import { getOrder, notifyStatus } from './orders.js'
import { findOrderForEvent, stageFor, trackingUrlFor, type CourierEvent } from './shiprocket-orders.js'

export type ApplyResult = 'advanced' | 'updated' | 'stale' | 'not_paid' | 'not_found' | 'unknown_order'

export async function applyCourierEvent(ev: CourierEvent, cfg: Config = loadConfig()): Promise<ApplyResult> {
  const before = await findOrderForEvent(ev)
  if (!before) {
    log('courier_event_unknown_order', { status: ev.status, sr_order_id: ev.srOrderId ?? undefined })
    return 'unknown_order'
  }
  const stage = stageFor(ev.status)
  const result = must(
    await db().rpc('courier_update', {
      p_order: before.id,
      p_to: stage === 'problem' ? null : stage,
      p_courier: ev.courierName,
      p_tracking: ev.awb,
      p_tracking_url: ev.trackingUrl ?? (ev.awb ? trackingUrlFor(ev.awb) : null),
      p_status: ev.status,
      p_status_at: ev.statusAt,
      p_etd: ev.etd,
    }),
    'courier_update',
  ) as Exclude<ApplyResult, 'unknown_order'>
  log('courier_event', { order_no: before.order_no, status: ev.status, result })

  if (result === 'advanced' && stage && stage !== 'problem') {
    // One email for the step reached (a jump from New straight to Delivered sends only "Delivered").
    await notifyStatus((await getOrder(before.id))!, stage, cfg)
  }
  if (result === 'updated' && stage === 'problem' && before.courier_status !== ev.status) {
    if (!before.needs_review) {
      must(await db().from('orders').update({ needs_review: true, review_reason: `courier: ${ev.status.toLowerCase()}`.slice(0, 80) }).eq('id', before.id), 'flag order')
    }
    if (cfg.adminAlertEmails.length) {
      const order = (await getOrder(before.id))!
      try {
        await sendMail({ to: cfg.adminAlertEmails, ...adminCourierProblem(order, ev.status, cfg), idempotencyKey: `order-${order.id}-courier-${ev.status.replace(/[^A-Z0-9]+/g, '-')}` })
      } catch (err) {
        log('courier_problem_email_failed', { order_no: order.order_no, message: err instanceof Error ? err.message.slice(0, 160) : 'error' })
      }
    }
  }
  return result
}
