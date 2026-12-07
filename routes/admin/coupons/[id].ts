import { z } from 'zod'
import { isResponse, requireAdmin } from '../../../server/admin-auth.js'
import { badRequest, json, lastSegment } from '../../../server/http.js'
import { deleteCoupon, setCouponActive, updateCoupon } from '../../../server/promos.js'
import { issuesByField } from '../../../server/zod-errors.js'
import { couponInputSchema } from '../../../src/shared/promos.js'

const idOf = (request: Request) => {
  const id = lastSegment(request)
  return z.string().uuid().safeParse(id).success ? id : null
}

/** PATCH /api/admin/coupons/:id — { active } toggles; a full CouponInput edits. */
export async function PATCH(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const id = idOf(request)
  if (!id) return badRequest('Invalid coupon id')
  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (raw && Object.keys(raw).length === 1 && typeof raw.active === 'boolean') {
    const c = await setCouponActive(id, raw.active)
    return c ? json({ coupon: c }) : json({ error: 'Coupon not found' }, { status: 404 })
  }
  const parsed = couponInputSchema.safeParse(raw)
  if (!parsed.success) return json({ error: 'Please check the highlighted fields.', fields: issuesByField(parsed.error) }, { status: 400 })
  const r = await updateCoupon(id, parsed.data)
  if ('error' in r) return json({ error: r.error, fields: { code: r.error } }, { status: 'status' in r ? r.status : 409 })
  return json({ coupon: r.coupon })
}

/** DELETE /api/admin/coupons/:id — deletes an unused coupon; a used one is deactivated. */
export async function DELETE(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const id = idOf(request)
  if (!id) return badRequest('Invalid coupon id')
  const result = await deleteCoupon(id)
  if (result === 'not_found') return json({ error: 'Coupon not found' }, { status: 404 })
  return json({ result })
}
