/**
 * WhatsApp cart reminders (docs/whatsapp.md): the cart drawer asks for a WhatsApp number; an hour
 * or more later, if no order came from that number, we send ONE reminder (template vc_cart_reminder)
 * with a link that puts the same cart back. Only in the daytime (IST), only with consent.
 */
import { randomBytes } from 'node:crypto'
import { db, must } from './db.js'
import { log } from './http.js'
import { cartReminderMessage, sendWhatsApp, whatsappConfig, whatsappEnabled, whatsappReason, type WhatsAppResult } from './whatsapp.js'

/** Wait this long after the cart was saved, so we don't nudge someone who is still shopping. */
export const REMIND_AFTER_MINUTES = 60
/** Too late to be useful (and to be welcome) after this. */
export const REMIND_WITHIN_HOURS = 48
/** Sent only between these hours, India time. */
export const SEND_FROM_HOUR_IST = 9
export const SEND_UNTIL_HOUR_IST = 21
export const LEAD_RETENTION_DAYS = 30

export type LeadRow = {
  id: string
  mobile: string
  qty: number
  status: 'waiting' | 'reminded' | 'ordered' | 'failed' | 'opted_out'
  updated_at: string
}

export async function saveLead(mobile: string, qty: number, consentText: string): Promise<string> {
  const token = randomBytes(18).toString('base64url')
  return must(await db().rpc('save_cart_lead', { p_mobile: mobile, p_qty: qty, p_consent_text: consentText, p_token: token }), 'save_cart_lead') as string
}

/** "Don't remind me": only the browser that saved the cart holds the token. */
export async function withdrawLead(token: string): Promise<boolean> {
  const gone = must(await db().from('cart_leads').delete().eq('token', token).select('id'), 'withdraw cart lead') as { id: string }[]
  return gone.length > 0
}

export const istHour = (now: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }).format(now)) % 24

export const inSendingHours = (now: Date) => {
  const h = istHour(now)
  return h >= SEND_FROM_HOUR_IST && h < SEND_UNTIL_HOUR_IST
}

/** Our side, not the customer's (token, template, billing, network): try again next hour. */
const RETRYABLE = new Set([190, 131042, 132001, 130429, 131000])

/** What to record after an attempt. */
export function leadOutcome(r: WhatsAppResult): { status: LeadRow['status']; last_error: string | null } {
  if (r.status === 'sent') return { status: 'reminded', last_error: null }
  if (r.status !== 'failed') return { status: 'waiting', last_error: null }
  const last_error = whatsappReason(r.code, r.message)
  if (r.code === 131050) return { status: 'opted_out', last_error }
  if (r.code === null || RETRYABLE.has(r.code)) return { status: 'waiting', last_error }
  return { status: 'failed', last_error }
}

/** Send every reminder that is due. Called hourly in the daytime by routes/cron/cart-reminders.ts. */
export async function sendDueReminders(now = new Date(), limit = 50) {
  const counts = { due: 0, sent: 0, ordered: 0, failed: 0, opted_out: 0, skipped: 0 }
  if (!inSendingHours(now)) return { ...counts, quiet: true }
  if (!whatsappEnabled() || !whatsappConfig()) return { ...counts, quiet: false, off: true }

  const latest = new Date(now.getTime() - REMIND_AFTER_MINUTES * 60_000).toISOString()
  const earliest = new Date(now.getTime() - REMIND_WITHIN_HOURS * 3600_000).toISOString()
  const due = must(
    await db().from('cart_leads').select('id, mobile, qty, status, updated_at').eq('status', 'waiting').lte('updated_at', latest).gte('updated_at', earliest).order('updated_at').limit(limit),
    'due cart leads',
  ) as LeadRow[]
  counts.due = due.length

  for (const lead of due) {
    // Ordered since saving the cart (paid or cash on delivery)? Then no reminder.
    const orders = must(
      await db().from('orders').select('id').eq('mobile', lead.mobile).in('payment_status', ['paid', 'cod', 'refunded', 'partially_refunded']).gte('created_at', lead.updated_at).limit(1),
      'orders since cart',
    ) as { id: string }[]
    if (orders.length) {
      must(await db().from('cart_leads').update({ status: 'ordered' }).eq('id', lead.id).eq('status', 'waiting'), 'lead ordered')
      counts.ordered++
      continue
    }
    // Claim it first, so two overlapping runs never send twice.
    const claimed = must(await db().from('cart_leads').update({ status: 'reminded', reminded_at: now.toISOString() }).eq('id', lead.id).eq('status', 'waiting').select('id'), 'claim lead') as { id: string }[]
    if (!claimed.length) continue

    const outcome = leadOutcome(await sendWhatsApp(cartReminderMessage(lead.mobile, lead.qty)))
    if (outcome.status !== 'reminded') must(await db().from('cart_leads').update({ ...outcome, reminded_at: null }).eq('id', lead.id), 'lead result')
    counts[outcome.status === 'reminded' ? 'sent' : outcome.status === 'opted_out' ? 'opted_out' : outcome.status === 'waiting' ? 'skipped' : 'failed']++
  }
  log('cart_reminders', counts)
  return { ...counts, quiet: false }
}

/** Privacy notice: saved carts are deleted 30 days after they were last saved. */
export async function purgeOldLeads(now = Date.now()) {
  const cutoff = new Date(now - LEAD_RETENTION_DAYS * 24 * 3600_000).toISOString()
  const gone = must(await db().from('cart_leads').delete().lt('updated_at', cutoff).select('id'), 'purge cart leads') as { id: string }[]
  return gone.length
}
