/**
 * Feature switches for this build.
 *
 * WHATSAPP_ENABLED — from the WHATSAPP_ENABLED env value (same one the server reads). While
 *   false, no page promises WhatsApp updates.
 * COD_ENABLED — on unless COD_ENABLED=false: checkout offers cash on delivery (+ the flat COD charge per order).
 * COURIER_SERVICEABILITY — true with live Shadowfax rates (src/lib/shipping.ts). Without them the
 *   checkout never says "Delivery available"; the pincode lookup only fills city/state.
 * GST_REGISTERED — from GST_REGISTERED (default true). false: the seller has no GSTIN, so the
 *   invoice is a plain one (never "GST invoice") and delivery is within Gujarat only.
 * META_PIXEL_ID — from VITE_META_PIXEL_ID. Empty: no Meta Pixel, no ad-cookie question, and the
 *   privacy notice says we use no advertising cookies.
 */
import { LIVE_SHIPPING } from './shipping'

export const WHATSAPP_ENABLED: boolean = __WHATSAPP_ENABLED__
export const COD_ENABLED: boolean = __COD_ENABLED__
const pixelId: string = import.meta.env.VITE_META_PIXEL_ID?.trim() ?? ''
export const META_PIXEL_ID = /^\d{10,20}$/.test(pixelId) ? pixelId : ''
export const COURIER_SERVICEABILITY = LIVE_SHIPPING
export const GST_REGISTERED: boolean = __GST_REGISTERED__
/** Delivery within Gujarat only (no GSTIN: inter-state supply needs GST registration). */
export const GUJARAT_ONLY = !GST_REGISTERED
/** What the customer's invoice is called. */
export const INVOICE_NAME = GST_REGISTERED ? 'GST invoice' : 'invoice'
