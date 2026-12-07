import { isResponse, requireAdmin } from '../../../server/admin-auth.js'
import { json } from '../../../server/http.js'
import { createCoupon, listCoupons } from '../../../server/promos.js'
import { issuesByField } from '../../../server/zod-errors.js'
import { couponInputSchema } from '../../../src/shared/promos.js'

/** GET /api/admin/coupons → { coupons } (with live state, discount given, pending orders) */
export async function GET(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  return json({ coupons: await listCoupons() })
}

/** POST /api/admin/coupons CouponInput → 201 { coupon } · 400 { error, fields } · 409 duplicate code */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const parsed = couponInputSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: 'Please check the highlighted fields.', fields: issuesByField(parsed.error) }, { status: 400 })
  const r = await createCoupon(parsed.data, admin.email)
  if ('error' in r) return json({ error: r.error, fields: { code: r.error } }, { status: 409 })
  return json({ coupon: r.coupon }, { status: 201 })
}
