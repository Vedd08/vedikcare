import { json, log } from '../../server/http.js'
import { allow, clientIp } from '../../server/rate-limit.js'
import { quoteShadowfax, shadowfaxConfig } from '../../server/shadowfax.js'
import { MAX_QTY } from '../../src/content/site.js'
import { deliversTo, PINCODE_RE } from '../../src/shared/checkout.js'
import { gstRegistered } from '../../server/config.js'

/**
 * GET /api/shipping/quote?pincode=395007&qty=2 — the live Shadowfax rate for checkout and the
 * Shop page's delivery check. The order is priced again on the server when it is created.
 *   200 { status: 'ok', paise, etdDays, etdDate, cod } | { status: 'not_serviceable' }   (cod: cash on delivery possible)
 *   400 bad pincode / qty · 404 live shipping is off · 429 too many checks · 503 courier unavailable
 */
export async function GET(request: Request) {
  if (!shadowfaxConfig()) return json({ status: 'off' }, { status: 404 })
  const url = new URL(request.url)
  const pincode = url.searchParams.get('pincode') ?? ''
  const qty = Number(url.searchParams.get('qty') ?? '1')
  if (!PINCODE_RE.test(pincode) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
    return json({ error: 'Enter a 6-digit pincode.' }, { status: 400 })
  }
  // Without a GSTIN the site delivers only within Gujarat (src/shared/checkout.ts).
  if (!deliversTo(!gstRegistered(), pincode)) return json({ status: 'not_serviceable' })
  // Fail open: a rate-limit store outage shouldn't hide shipping prices.
  const ok = await allow('shipping-quote', clientIp(request), 40, 600).catch(() => true)
  if (!ok) return json({ error: 'Too many checks. Please wait a few minutes.' }, { status: 429 })

  const r = await quoteShadowfax(pincode, qty)
  if (r.status === 'unavailable') return json({ status: 'unavailable' }, { status: 503 })
  if (r.status === 'not_serviceable') return json({ status: 'not_serviceable' })
  log('shipping_quote', { qty, paise: r.quote.paise, courier: r.quote.courierName })
  return json({ status: 'ok', paise: r.quote.paise, etdDays: r.quote.etdDays, etdDate: r.quote.etdDate, cod: r.quote.cod })
}
