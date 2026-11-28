/**
 * DEV ONLY — render an EXISTING invoice to a PDF file, optionally with config overrides, for review
 * (e.g. how it looks while the GST rate is still pending). Read-only: it never allocates an
 * invoice number and never writes to the database or storage.
 *
 *   npx tsx --env-file=.env scripts/preview-invoice.ts VC-000008 out.pdf [--rate-pending]
 */
import { writeFileSync } from 'node:fs'
import { loadConfig } from '../server/config'
import { db, isLocalDatabase } from '../server/db'
import { buildInvoiceData } from '../server/invoice-data'
import { renderInvoicePdf } from '../server/invoice-pdf'
import type { InvoiceRow, OrderRow } from '../server/types'

if (!isLocalDatabase()) throw new Error('local database only')
const [orderNo, out] = process.argv.slice(2)
if (!orderNo || !out) throw new Error('usage: preview-invoice.ts <VC-000001> <out.pdf> [--rate-pending]')
if (process.argv.includes('--rate-pending')) process.env.GST_RATE = ''

const { data: order } = await db().from('orders').select('*').eq('order_no', orderNo).single<OrderRow>()
if (!order) throw new Error(`no order ${orderNo}`)
const { data: invoice } = await db().from('invoices').select('*').eq('order_id', order.id).maybeSingle<InvoiceRow>()
if (!invoice) throw new Error(`${orderNo} has no invoice (not paid) — previews only render existing invoices`)
writeFileSync(out, await renderInvoicePdf(buildInvoiceData(order, invoice, loadConfig())))
console.log(`preview of ${invoice.invoice_no} (${orderNo}) → ${out}`)
