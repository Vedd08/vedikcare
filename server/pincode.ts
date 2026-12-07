import { PINCODE_RE } from '../src/shared/checkout.js'
import { normalizeState, type StateName } from '../src/shared/states.js'

/**
 * Pincode → city/state via India Post's public API (api.postalpincode.in).
 * It is free but slow (≈1.5–3.5 s) and occasionally down, so: hard timeout, and the
 * checkout always lets the customer type city and state manually.
 */
export type PincodeResult =
  | { status: 'found'; city: string; state: StateName; deliverable: boolean }
  | { status: 'not_found' }
  | { status: 'unavailable' }

type PostOffice = { District?: string; State?: string; DeliveryStatus?: string; Block?: string }
type ApiReply = { Status?: string; PostOffice?: PostOffice[] | null }[]

export const PINCODE_API = 'https://api.postalpincode.in/pincode/'

export async function lookupPincode(
  pin: string,
  { fetchImpl = fetch, timeoutMs = 4000 }: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<PincodeResult> {
  if (!PINCODE_RE.test(pin)) return { status: 'not_found' }
  let body: ApiReply
  try {
    const res = await fetchImpl(PINCODE_API + pin, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: 'application/json' } })
    if (!res.ok) return { status: 'unavailable' }
    body = (await res.json()) as ApiReply
  } catch {
    return { status: 'unavailable' } // timeout, network error or bad JSON
  }
  const offices = body?.[0]?.Status === 'Success' ? (body[0].PostOffice ?? []) : []
  if (!offices.length) return { status: 'not_found' }
  // Prefer a delivery office; its District is what people use as their city.
  const delivery = offices.filter((o) => o.DeliveryStatus === 'Delivery')
  const best = delivery[0] ?? offices[0]
  const state = best.State ? normalizeState(best.State) : undefined
  const city = (best.District || best.Block || '').trim()
  if (!state || !city) return { status: 'not_found' }
  return { status: 'found', city, state, deliverable: delivery.length > 0 }
}
