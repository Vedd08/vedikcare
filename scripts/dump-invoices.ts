/**
 * DEV ONLY — download the stored invoice PDFs from the LOCAL database into a folder, for review.
 *   npx tsx --env-file=.env scripts/dump-invoices.ts <out-dir>
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { db, isLocalDatabase } from '../server/db'
import { downloadInvoicePdf } from '../server/orders'
import type { InvoiceRow } from '../server/types'

if (!isLocalDatabase()) throw new Error('local database only')
const out = process.argv[2] ?? 'invoices-out'
mkdirSync(out, { recursive: true })
const { data } = await db().from('invoices').select('*, orders(order_no, state, gstin)').order('seq')
for (const inv of (data ?? []) as (InvoiceRow & { orders: { order_no: string; state: string; gstin: string | null } })[]) {
  const pdf = await downloadInvoicePdf(inv)
  if (!pdf) continue
  const name = `${inv.invoice_no.replace(/\//g, '-')}_${inv.orders.order_no}.pdf`
  writeFileSync(join(out, name), pdf)
  console.log(name, inv.orders.state, inv.orders.gstin ? 'B2B' : 'B2C', `taxable=${inv.taxable_paise} cgst=${inv.cgst_paise} sgst=${inv.sgst_paise} igst=${inv.igst_paise}`)
}
