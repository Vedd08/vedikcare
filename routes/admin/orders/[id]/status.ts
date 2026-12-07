import { z } from 'zod'
import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { badRequest, json, pathSegment } from '../../../../server/http.js'
import { advanceFulfilment } from '../../../../server/orders.js'

const body = z.object({
  to: z.enum(['packed', 'shipped', 'delivered']),
  courier: z.string().trim().max(60).optional(),
  tracking: z.string().trim().max(60).optional(),
  // The courier's tracking page; optional. https only (it is shown to the customer as a link).
  trackingUrl: z.union([z.literal(''), z.string().trim().max(500).url().startsWith('https://')]).optional(),
})

const MESSAGES = {
  not_found: [404, 'Order not found'],
  not_paid: [409, 'Only paid orders can be fulfilled'],
  invalid_transition: [409, 'That status change is not allowed from the current status'],
  tracking_required: [400, 'Enter the courier and tracking number'],
} as const

/** POST /api/admin/orders/:id/status { to, courier?, tracking? } — writes an event and emails the customer */
export async function POST(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const parsed = body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    const badUrl = parsed.error.issues.some((i) => i.path[0] === 'trackingUrl')
    return badRequest(badUrl ? 'The tracking link must be a full https:// address' : 'Invalid status change')
  }
  const { to, courier, tracking, trackingUrl } = parsed.data
  const result = await advanceFulfilment(pathSegment(request, 3), to, admin.email, courier, tracking, undefined, trackingUrl)
  if (result !== 'ok') {
    const [status, error] = MESSAGES[result]
    return json({ error }, { status })
  }
  return json({ ok: true })
}
