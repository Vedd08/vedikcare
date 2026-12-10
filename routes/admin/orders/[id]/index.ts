import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { db, must } from '../../../../server/db.js'
import { json, pathSegment } from '../../../../server/http.js'
import { courierPartner } from '../../../../server/courier.js'
import { shadowfaxConfig } from '../../../../server/shadowfax.js'
import { shiprocketConfig } from '../../../../server/shiprocket.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** GET /api/admin/orders/:id (uuid, or an order number like VC-000012 from the alert email) */
export async function GET(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const ref = pathSegment(request, 3)
  const q = db().from('orders').select('*')
  const { data: order, error } = UUID.test(ref)
    ? await q.eq('id', ref).maybeSingle()
    : /^VC-\d{6}$/.test(ref)
      ? await q.eq('order_no', ref).maybeSingle()
      : { data: null, error: null }
  if (error) throw new Error(error.message)
  if (!order) return json({ error: 'Order not found' }, { status: 404 })
  const sr = shiprocketConfig()
  const sfx = shadowfaxConfig()
  const [invoice, refunds, events] = await Promise.all([
    db()
      .from('invoices')
      .select('invoice_no, issued_at, is_draft, pdf_path, gst_rate_bp, taxable_paise, cgst_paise, sgst_paise, igst_paise, place_of_supply_code')
      .eq('order_id', order.id)
      .maybeSingle(),
    db().from('refunds').select('refund_id, amount_paise, status, created_at').eq('order_id', order.id).order('created_at'),
    db().from('order_events').select('type, source, detail, actor, created_at').eq('order_id', order.id).order('created_at', { ascending: false }).limit(50),
  ])
  return json({ order, invoice: must(invoice, 'invoice'), refunds: must(refunds, 'refunds'), events: must(events, 'events'), shiprocket: !!sr, autoShip: !!sr?.autoShip, partner: courierPartner(), shadowfaxEnv: sfx?.env ?? null })
}
