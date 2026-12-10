/**
 * Checkout input validation — the same schema runs in the browser (instant field
 * errors) and on the server (/api/orders/create never trusts the client).
 */
import { z } from 'zod'
import { MAX_QTY } from '../content/site.js'
import { STATE_NAMES, STATES } from './states.js'

export const MOBILE_RE = /^[6-9]\d{9}$/
export const PINCODE_RE = /^[1-9]\d{5}$/

/**
 * Without a GSTIN the seller may only supply goods within Gujarat (inter-state supply needs GST
 * registration), so the site then delivers only there. Gujarat pincodes are 36xxxx–39xxxx; the few
 * in that range that belong to Diu, Daman and Dadra-Nagar Haveli are caught by the state.
 */
export const GUJARAT = 'Gujarat'
export const GUJARAT_ONLY_TEXT = 'For now we deliver only within Gujarat.'
export function deliversTo(gujaratOnly: boolean, pincode: string, state?: string) {
  return !gujaratOnly || (/^3[6-9]\d{4}$/.test(pincode) && (state === undefined || state === GUJARAT))
}
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** GSTIN: format, a real state code, and the mod-36 check digit (last character). */
export function isValidGstin(raw: string) {
  const g = raw.trim().toUpperCase()
  if (!GSTIN_RE.test(g)) return false
  const code = g.slice(0, 2)
  if (code !== '97' && !STATE_CODES.has(code)) return false
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const product = GSTIN_CHARS.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2)
    sum += Math.floor(product / 36) + (product % 36)
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36] === g[14]
}
const STATE_CODES = new Set<string>(STATES.map((s) => s.code))

/** Mobile: digits only, drop a leading +91 / 91 / 0. */
export const normalizeMobile = (raw: string) => raw.replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '')

const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `Please enter your ${label}.`)
    .max(max, `${label[0].toUpperCase() + label.slice(1)} is too long (max ${max} characters).`)

export const checkoutSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.')),
    mobile: z
      .string()
      .transform(normalizeMobile)
      .pipe(z.string().regex(MOBILE_RE, 'Enter a 10-digit Indian mobile number starting with 6–9.')),
    name: text(2, 80, 'full name'),
    line1: text(3, 120, 'flat / house no. and building'),
    line2: text(3, 120, 'area, street or sector'),
    landmark: z.string().trim().max(80, 'Landmark is too long (max 80 characters).').optional().default(''),
    pincode: z.string().trim().regex(PINCODE_RE, 'Enter a valid 6-digit pincode.'),
    city: text(2, 60, 'city'),
    state: z.enum(STATE_NAMES, 'Please select your state.'),
    wantsGst: z.boolean().default(false),
    gstin: z.string().trim().toUpperCase().optional().default(''),
    businessName: z.string().trim().max(120, 'Business name is too long (max 120 characters).').optional().default(''),
    qty: z.number().int().min(1).max(MAX_QTY),
    /** Optional coupon; the server validates it and computes the discount. */
    couponCode: z.string().trim().max(30).optional().default(''),
    /** Pay online (Razorpay) or cash on delivery (adds the COD charge; only when COD is switched on). */
    paymentMethod: z.enum(['online', 'cod']).optional().default('online'),
  })
  .superRefine((v, ctx) => {
    if (!v.wantsGst) return
    if (!isValidGstin(v.gstin)) ctx.addIssue({ code: 'custom', path: ['gstin'], message: 'Enter a valid 15-character GSTIN.' })
    if (v.businessName.length < 2) ctx.addIssue({ code: 'custom', path: ['businessName'], message: 'Please enter the registered business name.' })
  })

export type CheckoutInput = z.input<typeof checkoutSchema>
export type CheckoutData = z.output<typeof checkoutSchema>
export type CheckoutField = Exclude<keyof CheckoutInput, 'qty' | 'wantsGst' | 'couponCode' | 'paymentMethod'>

/** Field → first error message. */
export function fieldErrors(error: z.ZodError): Partial<Record<CheckoutField, string>> {
  const out: Partial<Record<CheckoutField, string>> = {}
  for (const issue of error.issues) {
    const key = issue.path[0] as CheckoutField
    if (key && !out[key]) out[key] = issue.message
  }
  return out
}
