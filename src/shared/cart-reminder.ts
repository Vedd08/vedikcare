/**
 * "Remind me on WhatsApp" in the cart (server/cart-reminders.ts). The consent wording lives here so
 * the cart shows, and the server stores as proof of consent, exactly the same words.
 */
import { z } from 'zod'
import { MOBILE_RE, normalizeMobile } from './checkout.js'

export const CART_REMINDER_CONSENT =
  'I agree to receive one WhatsApp message from VedikCare about this cart. My number is used only for this reminder and is deleted within 30 days.'

export const cartReminderSchema = z.object({
  mobile: z
    .string()
    .trim()
    .transform(normalizeMobile)
    .pipe(z.string().regex(MOBILE_RE, 'Enter a 10-digit Indian mobile number starting with 6–9.')),
  qty: z.number().int().min(1).max(99),
  consent: z.literal(true, 'Please tick the box to agree.'),
})
export type CartReminderInput = z.input<typeof cartReminderSchema>
