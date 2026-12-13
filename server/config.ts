/**
 * Server configuration from environment variables (never exposed to the browser).
 * Read lazily so tests and scripts can set process.env first.
 */
import { FREE_DELIVERY, type Shipping } from '../src/shared/pricing.js'

export type PaymentsMode = 'test' | 'live'

export type GstConfig = {
  /**
   * The seller is registered under GST (default). GST_REGISTERED=false: no GSTIN yet, so invoices
   * carry no GST and the site delivers only within Gujarat; live payments need no GST details.
   */
  registered: boolean
  sellerGstin: string | null
  hsn: string | null
  /** basis points: 18% → 1800; null while pending from the CA */
  rateBp: number | null
  invoicePrefix: string | null
  /** true when every GST detail needed for a real tax invoice is present */
  complete: boolean
}

export type Config = {
  paymentsMode: PaymentsMode
  gst: GstConfig
  /** Invoice series to allocate from: 'TEST' in test mode, the approved prefix in live mode. */
  invoiceSeries: string
  /** Draft invoices carry the "DRAFT — TEST" watermark (test mode, or a registered seller's GST details incomplete). */
  invoiceDraft: boolean
  shipping: Shipping
  /** Cash on delivery offered at checkout: on unless COD_ENABLED=false (decided 13 Dec 2026). */
  codEnabled: boolean
  whatsappEnabled: boolean
  adminEmails: string[]
  adminAlertEmails: string[]
  /** Who receives /contact form messages (falls back to the admin alert list). */
  contactEmails: string[]
  mailFrom: string
  siteUrl: string
}

/**
 * Taking real payments (PAYMENTS_MODE=live)? Cheap, never throws: for filters like hiding test orders
 * from the admin. loadConfig() still enforces everything live mode requires.
 */
export const paymentsLive = () => process.env.PAYMENTS_MODE?.trim().toLowerCase() === 'live'

/** Registered under GST? Cheap, never throws (see GstConfig.registered). */
export const gstRegistered = () => process.env.GST_REGISTERED?.trim().toLowerCase() !== 'false'

const env = (k: string) => {
  const v = process.env[k]
  return v === undefined || v.trim() === '' ? null : v.trim()
}
const list = (k: string) =>
  (env(k) ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)

export function parseGstRate(raw: string | null): number | null {
  if (raw === null) return null
  const pct = Number(raw.replace('%', ''))
  if (!Number.isFinite(pct) || pct < 0 || pct > 40) throw new Error(`GST_RATE must be a percentage like 18, got "${raw}"`)
  return Math.round(pct * 100)
}

export function loadConfig(): Config {
  const mode = (env('PAYMENTS_MODE') ?? 'test').toLowerCase()
  if (mode !== 'test' && mode !== 'live') throw new Error('PAYMENTS_MODE must be "test" or "live"')

  const registered = gstRegistered()
  const gst: GstConfig = registered
    ? {
        registered,
        sellerGstin: env('SELLER_GSTIN'),
        hsn: env('HSN_CODE'),
        rateBp: parseGstRate(env('GST_RATE')),
        invoicePrefix: env('INVOICE_PREFIX'),
        complete: false,
      }
    : // No GSTIN: no GST on invoices. The HSN code still goes to the courier when known.
      { registered, sellerGstin: null, hsn: env('HSN_CODE'), rateBp: null, invoicePrefix: env('INVOICE_PREFIX') ?? 'VC', complete: false }
  gst.complete = registered && !!(gst.sellerGstin && gst.hsn && gst.rateBp !== null && gst.invoicePrefix)

  if (mode === 'live') {
    // A registered seller takes no real money until the CA-supplied GST details exist.
    if (registered && !gst.complete) throw new Error('PAYMENTS_MODE=live refused: SELLER_GSTIN, HSN_CODE, GST_RATE and INVOICE_PREFIX must all be set (or GST_REGISTERED=false)')
    if (gst.invoicePrefix!.toUpperCase().startsWith('TEST')) throw new Error('INVOICE_PREFIX may not start with TEST in live mode')
    if ((env('RAZORPAY_KEY_ID') ?? '').startsWith('rzp_test_')) throw new Error('PAYMENTS_MODE=live refused: RAZORPAY_KEY_ID is a test key')
  } else if ((env('RAZORPAY_KEY_ID') ?? '').startsWith('rzp_live_')) {
    throw new Error('PAYMENTS_MODE=test refused: RAZORPAY_KEY_ID is a live key')
  }

  const live = mode === 'live'
  return {
    paymentsMode: mode,
    gst,
    invoiceSeries: live ? gst.invoicePrefix! : 'TEST',
    invoiceDraft: !live || (registered && !gst.complete),
    // Shadowfax connected (server/shadowfax.ts) → checkout checks each pincode with it. Delivery is
    // free either way (src/shared/pricing.ts).
    shipping: env('SHADOWFAX_TOKEN') ? { status: 'live' } : FREE_DELIVERY,
    codEnabled: env('COD_ENABLED')?.toLowerCase() !== 'false',
    whatsappEnabled: env('WHATSAPP_ENABLED') === 'true',
    adminEmails: list('ADMIN_EMAILS'),
    adminAlertEmails: list('ADMIN_ALERT_EMAILS'),
    contactEmails: list('CONTACT_EMAILS').length ? list('CONTACT_EMAILS') : list('ADMIN_ALERT_EMAILS'),
    mailFrom: env('MAIL_FROM') ?? 'VedikCare <orders@localhost>',
    siteUrl: (env('SITE_URL') ?? 'http://localhost:5199').replace(/\/$/, ''),
  }
}
