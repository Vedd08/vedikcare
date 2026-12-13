/** The "Order number" box on /track: shared by the page (instant hints) and /api/order/lookup. */
import { MOBILE_RE, normalizeMobile } from './checkout.js'

/** "vc 321", "VC-000321", "321" → "VC-000321" */
export function normalizeOrderNo(raw: string) {
  const digits = raw.replace(/\D/g, '')
  return digits ? `VC-${digits.padStart(6, '0')}` : ''
}

/**
 * What the customer typed in the "Order number" box:
 *   our order number ("VC-000321", "vc321", "#321", "321") · the courier tracking number
 *   (Shadowfax AWB, e.g. "SF47123028257") · a mobile number typed in the wrong box · nothing usable.
 */
export type OrderRef = { kind: 'order'; orderNo: string } | { kind: 'tracking'; trackingNo: string } | { kind: 'mobile' } | { kind: 'invalid' }

export function parseOrderRef(raw: string): OrderRef {
  const s = raw.toUpperCase().replace(/[\s#]/g, '')
  if (/^VC-?\d{1,8}$/.test(s) || /^\d{1,6}$/.test(s)) return { kind: 'order', orderNo: normalizeOrderNo(s) }
  if (MOBILE_RE.test(normalizeMobile(s)) && /^\+?\d+$/.test(s)) return { kind: 'mobile' }
  if (/^[A-Z0-9-]{8,30}$/.test(s) && /\d/.test(s)) return { kind: 'tracking', trackingNo: s }
  return { kind: 'invalid' }
}

export const ORDER_REF_ERRORS = {
  mobile: 'That’s a mobile number — put it in the second box. The order number starts with VC- (for example VC-000123). Don’t have it? Tap “Email it to me” below.',
  invalid: 'Enter the order number (it starts with VC-, for example VC-000123) or the courier tracking number.',
} as const
