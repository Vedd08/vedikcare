/**
 * Contact form validation: the same schema runs in the browser (instant field errors) and on
 * the server (/api/contact never trusts the client).
 */
import { z } from 'zod'
import { MOBILE_RE, normalizeMobile } from './checkout.js'

/** "My personal data": requests under the DPDP Act (access, correction, erasure, grievance), see the privacy notice. */
export const CONTACT_TOPICS = ['Order or delivery', 'Product question', 'Bulk or business order', 'My personal data', 'Something else'] as const
export type ContactTopic = (typeof CONTACT_TOPICS)[number]

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(80, 'Name is too long (max 80 characters).'),
  email: z.string().trim().toLowerCase().max(120, 'Email is too long.').pipe(z.email('Please enter a valid email address.')),
  /** Optional 10-digit Indian mobile (+91 / 0 / spaces allowed). */
  mobile: z
    .string()
    .trim()
    .max(20)
    .transform(normalizeMobile)
    .refine((m) => m === '' || MOBILE_RE.test(m), 'Enter a 10-digit mobile number, or leave it empty.'),
  topic: z.enum(CONTACT_TOPICS, 'Please choose a topic.'),
  /** Optional, e.g. "VC-000321". */
  orderNo: z.string().trim().max(20, 'Order number is too long.'),
  message: z.string().trim().min(10, 'Please write a little more (at least 10 characters).').max(2000, 'Message is too long (max 2000 characters).'),
  /** Honeypot: a hidden field people never fill in. Anything here = a bot. */
  website: z.string().max(200).optional(),
})

export type ContactInput = z.input<typeof contactSchema>
export type ContactField = Exclude<keyof ContactInput, 'website'>

export function contactFieldErrors(error: z.ZodError): Partial<Record<ContactField, string>> {
  const out: Partial<Record<ContactField, string>> = {}
  for (const issue of error.issues) {
    const key = issue.path[0] as ContactField
    if (key && !out[key]) out[key] = issue.message
  }
  return out
}
