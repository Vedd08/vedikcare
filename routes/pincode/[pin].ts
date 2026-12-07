import { badRequest, json, lastSegment, log } from '../../server/http.js'
import { lookupPincode } from '../../server/pincode.js'
import { PINCODE_RE } from '../../src/shared/checkout.js'

/**
 * GET /api/pincode/:pin → { status: 'found', city, state, deliverable } | { status: 'not_found' | 'unavailable' }
 * Found results are cached at the edge for 30 days (pincodes rarely change).
 */
export async function GET(request: Request) {
  const pin = lastSegment(request)
  if (!PINCODE_RE.test(pin)) return badRequest('Pincode must be 6 digits.')
  const started = Date.now()
  const result = await lookupPincode(pin)
  log('pincode_lookup', { status: result.status, ms: Date.now() - started })
  if (result.status === 'found') return json(result, { cache: 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400' })
  if (result.status === 'not_found') return json(result, { cache: 'public, max-age=3600, s-maxage=86400' })
  return json(result, { status: 503 })
}
