/**
 * Which delivery partner the site uses for new orders: Shadowfax when SHADOWFAX_TOKEN is set
 * (server/shadowfax.ts), otherwise Shiprocket when its SHIPROCKET_* variables are set
 * (server/shiprocket.ts), otherwise none (fixed SHIPPING_PAISE, orders fulfilled by hand).
 */
import { quoteShadowfax, shadowfaxConfig } from './shadowfax.js'
import { quoteShipping as quoteShiprocket, shiprocketConfig, type QuoteResult } from './shiprocket.js'

export type CourierPartner = 'shadowfax' | 'shiprocket'

export function courierPartner(env: Record<string, string | undefined> = process.env): CourierPartner | null {
  if (shadowfaxConfig(env)) return 'shadowfax'
  if (shiprocketConfig(env)) return 'shiprocket'
  return null
}

/** The live shipping quote from whichever partner is in use. */
export function quoteShipping(pincode: string, qty: number): Promise<QuoteResult> {
  return courierPartner() === 'shadowfax' ? quoteShadowfax(pincode, qty) : quoteShiprocket(pincode, qty)
}
