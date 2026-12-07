import { json, log } from '../../server/http.js'
import { publicOffers } from '../../server/promos.js'

/** GET /api/offers → PublicOffer[] (live offers for the website; cached for a minute). */
export async function GET() {
  try {
    return json({ offers: await publicOffers() }, { cache: 'public, max-age=60, s-maxage=60, stale-while-revalidate=300' })
  } catch (err) {
    log('offers_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    // The website simply shows no offers.
    return json({ offers: [] }, { cache: 'no-store' })
  }
}
