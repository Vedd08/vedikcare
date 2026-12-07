import { isResponse, requireAdmin } from '../../../../server/admin-auth.js'
import { loadConfig } from '../../../../server/config.js'
import { json, pathSegment } from '../../../../server/http.js'
import { generateInvoicePdf, getInvoice, getOrder, invoiceSignedUrl } from '../../../../server/orders.js'

/** GET /api/admin/orders/:id/invoice → { url } (signed, valid 5 minutes) */
export async function GET(request: Request) {
  const admin = await requireAdmin(request)
  if (isResponse(admin)) return admin
  const id = pathSegment(request, 3)
  const order = await getOrder(id)
  let inv = order ? await getInvoice(id) : null
  if (!order || !inv) return json({ error: 'No invoice for this order' }, { status: 404 })
  if (!inv.pdf_path) {
    await generateInvoicePdf(order, inv, loadConfig())
    inv = (await getInvoice(id))!
  }
  return json({ url: await invoiceSignedUrl(inv, 300) })
}
