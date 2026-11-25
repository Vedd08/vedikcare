/**
 * Feature switches for this build.
 *
 * WHATSAPP_ENABLED — from the WHATSAPP_ENABLED env value (same one the server reads). While
 *   false, no page promises WhatsApp updates.
 * COURIER_SERVICEABILITY — stays false until a courier serviceability check exists. Until then
 *   the checkout never says "Delivery available"; the pincode lookup only fills city/state.
 */
export const WHATSAPP_ENABLED: boolean = __WHATSAPP_ENABLED__
export const COURIER_SERVICEABILITY = false
