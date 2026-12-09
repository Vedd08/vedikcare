/**
 * Feature switches for this build.
 *
 * WHATSAPP_ENABLED — from the WHATSAPP_ENABLED env value (same one the server reads). While
 *   false, no page promises WhatsApp updates.
 * COD_ENABLED — from COD_ENABLED: checkout offers cash on delivery (+ the COD charge per box).
 * COURIER_SERVICEABILITY — true with live Shiprocket rates (src/lib/shipping.ts). Without them the
 *   checkout never says "Delivery available"; the pincode lookup only fills city/state.
 */
import { LIVE_SHIPPING } from './shipping'

export const WHATSAPP_ENABLED: boolean = __WHATSAPP_ENABLED__
export const COD_ENABLED: boolean = __COD_ENABLED__
export const COURIER_SERVICEABILITY = LIVE_SHIPPING
