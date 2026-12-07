import { isResponse, requireAdmin } from '../../../server/admin-auth.js'
import { json } from '../../../server/http.js'
import { createOffer, listOffers } from '../../../server/promos.js'
import { issuesByField } from '../../../server/zod-errors.js'
import { offerInputSchema } from '../../../src/shared/promos.js'

/** GET /api/admin/offers → { offers } */
export async function GET(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  return json({ offers: await listOffers() })
}

/** POST /api/admin/offers OfferInput → 201 { offer } · 400 { error, fields } */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const parsed = offerInputSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: 'Please check the highlighted fields.', fields: issuesByField(parsed.error) }, { status: 400 })
  return json({ offer: await createOffer(parsed.data, admin.email) }, { status: 201 })
}
