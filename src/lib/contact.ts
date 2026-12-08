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
