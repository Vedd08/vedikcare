import { z } from 'zod'
import { saveLead, withdrawLead } from '../../server/cart-reminders.js'
import { json, log } from '../../server/http.js'
import { allow, clientIp } from '../../server/rate-limit.js'
import { whatsappEnabled } from '../../server/whatsapp.js'
import { CART_REMINDER_CONSENT, cartReminderSchema } from '../../src/shared/cart-reminder.js'

/**
 * POST /api/cart/remind { mobile, qty, consent: true } — "Remind me on WhatsApp" in the cart drawer.
 * Saves the cart for one WhatsApp reminder (server/cart-reminders.ts).
 *   200 { ok, token } · 400 field error · 429 too many · 503 WhatsApp off
 */
export async function POST(request: Request) {
  try {
    if (!whatsappEnabled()) return json({ error: 'WhatsApp reminders aren’t available right now.' }, { status: 503 })
    const parsed = cartReminderSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? 'Please check your number.' }, { status: 400 })
    const { mobile, qty } = parsed.data
    if (!(await allow('cart-remind', clientIp(request), 10, 3600))) return json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    // A number can't be signed up over and over (by anyone).
    if (!(await allow('cart-remind-mobile', mobile, 5, 86_400))) return json({ error: 'Too many requests. Please try again tomorrow.' }, { status: 429 })
    const token = await saveLead(mobile, qty, CART_REMINDER_CONSENT)
    log('cart_lead_saved', { qty })
    return json({ ok: true, token })
  } catch (err) {
    log('cart_lead_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'We couldn’t save your cart right now. Please try again.' }, { status: 500 })
  }
}

/** DELETE /api/cart/remind { token } — "Don't remind me": withdraws consent and deletes the number. 200 { ok } */
export async function DELETE(request: Request) {
  const parsed = z.object({ token: z.string().min(10).max(64) }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: 'Missing token.' }, { status: 400 })
  try {
    await withdrawLead(parsed.data.token)
    return json({ ok: true })
  } catch (err) {
    log('cart_lead_withdraw_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Please try again.' }, { status: 500 })
  }
}
