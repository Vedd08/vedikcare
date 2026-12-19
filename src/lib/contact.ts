import { site } from '../content/site'

const { contact } = site

/** A value still waiting for the client ("[CLIENT EMAIL]", "#" or empty). */
export const isPlaceholder = (v: string) => v.startsWith('[') || v === '#' || v === ''

/** mailto: link, or undefined while the email is a placeholder. */
export const emailHref = isPlaceholder(contact.email) ? undefined : `mailto:${contact.email}`
export const emailAltHref = isPlaceholder(contact.emailAlt) ? undefined : `mailto:${contact.emailAlt}`

const phoneDigits = contact.phone.replace(/\D/g, '')
const intlPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits
/** wa.me link, or undefined while the number is a placeholder. */
export const whatsappHref = phoneDigits.length >= 10 ? `https://wa.me/${intlPhone}` : undefined
/** tel: link, or undefined while the number is a placeholder. */
export const telHref = phoneDigits.length >= 10 ? `tel:+${intlPhone}` : undefined

/** WhatsApp chat with an "I'm outside Gujarat" message typed in, ready for the customer to send. */
export function whatsappOrderHref({ pincode, state, qty }: { pincode: string; state?: string; qty: number }): string | undefined {
  if (!whatsappHref) return undefined
  const place = [state, pincode && `pincode ${pincode}`].filter(Boolean).join(', ')
  const text = `Hello VedikCare, I would like ${qty} ${qty === 1 ? 'box' : 'boxes'} of ${site.product.fullName}.${place ? ` My delivery address is in ${place}.` : ''} Please tell me when you can deliver here.`
  return `${whatsappHref}?text=${encodeURIComponent(text)}`
}

type Request = { name: string; mobile: string; email: string; line1: string; line2: string; landmark: string; city: string; state: string; pincode: string; qty: number; coupon?: string }
/** WhatsApp chat with the checkout details typed in: an order request from outside Gujarat, unpaid. */
export function whatsappRequestHref(r: Request): string | undefined {
  if (!whatsappHref) return undefined
  const address = [r.line1, r.line2, r.landmark, r.city, `${r.state} - ${r.pincode}`].map((v) => v.trim()).filter(Boolean).join(', ')
  const text = [
    'Hello VedikCare, I would like to order (not paid yet):',
    '',
    `Product: ${site.product.fullName}`,
    `Quantity: ${r.qty} ${r.qty === 1 ? 'box' : 'boxes'}`,
    ...(r.coupon ? [`Coupon: ${r.coupon}`] : []),
    '',
    `Name: ${r.name.trim()}`,
    `Mobile: ${r.mobile}`,
    `Email: ${r.email.trim()}`,
    `Address: ${address}`,
  ].join('\n')
  return `${whatsappHref}?text=${encodeURIComponent(text)}`
}
