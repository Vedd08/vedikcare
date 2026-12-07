import { z } from 'zod'
import { isResponse, requireAdmin } from '../../../server/admin-auth.js'
import { badRequest, json, lastSegment } from '../../../server/http.js'
import { deleteOffer, setOfferActive, updateOffer } from '../../../server/promos.js'
import { issuesByField } from '../../../server/zod-errors.js'
import { offerInputSchema } from '../../../src/shared/promos.js'

const idOf = (request: Request) => {
  const id = lastSegment(request)
  return z.string().uuid().safeParse(id).success ? id : null
}

/** PATCH /api/admin/offers/:id — { active } toggles; a full OfferInput edits. */
export async function PATCH(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const id = idOf(request)
  if (!id) return badRequest('Invalid offer id')
  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (raw && Object.keys(raw).length === 1 && typeof raw.active === 'boolean') {
    const o = await setOfferActive(id, raw.active)
    return o ? json({ offer: o }) : json({ error: 'Offer not found' }, { status: 404 })
  }
  const parsed = offerInputSchema.safeParse(raw)
  if (!parsed.success) return json({ error: 'Please check the highlighted fields.', fields: issuesByField(parsed.error) }, { status: 400 })
  const o = await updateOffer(id, parsed.data)
  return o ? json({ offer: o }) : json({ error: 'Offer not found' }, { status: 404 })
}

/** DELETE /api/admin/offers/:id */
export async function DELETE(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const id = idOf(request)
  if (!id) return badRequest('Invalid offer id')
  return (await deleteOffer(id)) ? json({ result: 'deleted' }) : json({ error: 'Offer not found' }, { status: 404 })
}
