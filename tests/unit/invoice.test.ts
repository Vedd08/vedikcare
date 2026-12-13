import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as fontkit from 'fontkit'
import { describe, expect, it } from 'vitest'
import type { Config } from '../../server/config'
import { buildInvoiceData, isPending } from '../../server/invoice-data'
import { renderInvoicePdf } from '../../server/invoice-pdf'
import type { InvoiceRow, OrderRow } from '../../server/types'

const base: Config = {
  paymentsMode: 'test',
  gst: { registered: true, sellerGstin: null, hsn: null, rateBp: 1800, invoicePrefix: null, complete: false },
  invoiceSeries: 'TEST',
  invoiceDraft: true,
  shipping: { status: 'set', paise: 0 },
  codEnabled: false,
  whatsappEnabled: false,
  adminEmails: [],
  adminAlertEmails: [],
  contactEmails: [],
  mailFrom: 'x',
  siteUrl: 'http://localhost',
}

const order = (o: Partial<OrderRow> = {}): OrderRow =>
  ({
    id: 'o1', order_no: 'VC-000128', public_token: 't', is_test: true, email: 'aarav@example.com', mobile: '9876543210', name: 'Aarav Shah',
    line1: 'B-204, Sample Residency', line2: 'Vesu', landmark: '', pincode: '395007', city: 'Surat', state: 'Gujarat', state_code: '24',
    gstin: null, business_name: null, qty: 1, unit_price_paise: 223920, unit_mrp_paise: 279900, subtotal_paise: 223920, discount_paise: 55980,
    shipping_paise: 0, total_paise: 223920, currency: 'INR', refunded_paise: 0, payment_status: 'paid', razorpay_order_id: 'order_x',
    razorpay_payment_id: 'pay_x', payment_method: 'upi', paid_at: '2026-11-25T05:12:00Z', ...o,
  }) as OrderRow
const invoice: InvoiceRow = { id: 'i1', order_id: 'o1', invoice_no: 'TEST/26-27/0128', series: 'TEST', fy: '26-27', seq: 128, is_draft: true, issued_at: '2026-11-25T05:12:00Z', place_of_supply_code: null, gst_rate_bp: null, taxable_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, pdf_path: null }

const label = (c: unknown) => (typeof c === 'string' ? c : (c as { pending: string }).pending)

describe('invoice data', () => {
  it('Gujarat order: CGST + SGST lines, place of supply = delivery state', () => {
    const d = buildInvoiceData(order(), invoice, base)
    expect(d.placeOfSupply).toBe('Gujarat (24)')
    expect(d.totals.map((t) => label(t.label))).toEqual(['MRP', 'Discount (20%)', 'Taxable value', 'CGST @ 9%', 'SGST @ 9%', 'Shipping', 'Total paid'])
    expect(d.totals.at(-1)!.value).toBe('₹2,239.20')
    expect(d.amountInWords).toBe('Indian Rupees Two Thousand Two Hundred Thirty-Nine and Twenty Paise Only')
    expect(d.stored).toMatchObject({ placeOfSupplyCode: '24', taxable: 189762, cgst: 17079, sgst: 17079, igst: 0 })
  })

  it('other-state B2B order: IGST, business name billed, GSTIN shown', () => {
    const d = buildInvoiceData(order({ state: 'Maharashtra', state_code: '27', gstin: '27AAPFU0939F1ZV', business_name: 'Sample Traders', city: 'Mumbai', pincode: '400053' }), invoice, base)
    expect(d.placeOfSupply).toBe('Maharashtra (27)')
    expect(d.totals.map((t) => label(t.label))).toContain('IGST @ 18%')
    expect(d.billTo.name).toBe('Sample Traders')
    expect(d.billTo.gstin).toBe('Buyer GSTIN: 27AAPFU0939F1ZV')
    expect(d.stored.igst).toBe(34157)
  })

  it('while the CA details are pending, tax figures and GSTIN/HSN are placeholders', () => {
    const d = buildInvoiceData(order(), invoice, { ...base, gst: { ...base.gst, rateBp: null } })
    expect(isPending(d.seller.gstin)).toBe(true)
    expect(isPending(d.rows[0].hsn)).toBe(true)
    expect(isPending(d.rows[0].taxable)).toBe(true)
    expect(d.stored.taxable).toBeNull()
    expect(d.draft).toBe(true)
  })

  it('cash on delivery: a COD charge line taxed like shipping, and the total reads "pay on delivery"', () => {
    const cod = order({ payment_status: 'cod', payment_method: 'cod', razorpay_order_id: null, razorpay_payment_id: null, paid_at: null, cod_fee_paise: 10000, total_paise: 223920 + 10000 })
    const d = buildInvoiceData(cod, invoice, base)
    expect(d.rows.map((r) => r.description)).toContain('Cash on delivery charge')
    expect(d.paymentLine).toBe('Cash on delivery')
    expect(d.totals.at(-1)).toMatchObject({ label: 'Total (pay on delivery)', value: '₹2,339.20' })
    // Taxable value + GST still adds up to everything charged.
    const s = d.stored
    expect(s.taxable! + (s.cgst ?? 0) + (s.sgst ?? 0) + (s.igst ?? 0)).toBe(cod.total_paise)
  })

  it('masks the mobile number on the invoice', () => {
    expect(buildInvoiceData(order(), invoice, base).shipTo.contact).toBe('+91 98XXX XX210')
  })

  it('no GSTIN (GST_REGISTERED=false): a plain invoice without any GST', () => {
    const plain: Config = { ...base, paymentsMode: 'live', invoiceDraft: false, gst: { registered: false, sellerGstin: null, hsn: null, rateBp: null, invoicePrefix: 'VC', complete: false } }
    const shipped = order({ shipping_paise: 4700, total_paise: 223920 + 4700, gstin: '24AAPFU0939F1ZV', business_name: 'Ignored Traders' })
    const d = buildInvoiceData(shipped, { ...invoice, is_draft: false, invoice_no: 'VC/26-27/0001' }, plain)
    expect(d.title).toBe('Invoice')
    expect(d.draft).toBe(false)
    expect(d.seller.gstin).toBe('Not registered')
    expect(d.billTo).toMatchObject({ name: 'Aarav Shah', gstin: '' })
    expect(d.totals.map((t) => label(t.label))).toEqual(['MRP', 'Discount (20%)', 'Shipping', 'Total paid'])
    expect(d.totals.at(-1)!.value).toBe('₹2,286.20')
    expect(d.rows.map((r) => [r.description, r.gst])).toEqual([[expect.stringContaining('Protein'), '—'], ['Shipping', '—']])
    expect(d.rows.some((r) => [r.hsn, r.taxable, r.gst].some(isPending))).toBe(false)
    expect(d.taxNote).toMatch(/not registered under GST/)
    expect(d.stored).toEqual({ placeOfSupplyCode: '24', rateBp: null, taxable: null, cgst: null, sgst: null, igst: null })
  })

  it('a registered seller gets a Tax Invoice', () => {
    expect(buildInvoiceData(order(), invoice, base).title).toBe('Tax Invoice')
  })
})

describe('invoice PDF', () => {
  it('bundled fonts contain the ₹ glyph (U+20B9)', () => {
    for (const f of ['Montserrat-500', 'Montserrat-700', 'Montserrat-800', 'PlayfairDisplay-800']) {
      const font = fontkit.create(readFileSync(join(process.cwd(), 'server/fonts', `${f}.ttf`))) as fontkit.Font
      expect(font.hasGlyphForCodePoint(0x20b9), f).toBe(true)
      expect(font.glyphForCodePoint(0x20b9).id, f).not.toBe(0) // not .notdef (empty box)
    }
  })

  it('renders an A4 PDF with the fonts embedded', async () => {
    const pdf = await renderInvoicePdf(buildInvoiceData(order(), invoice, base))
    const text = Buffer.from(pdf).toString('latin1')
    const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(text)
    expect({
      isPdf: text.startsWith('%PDF-'),
      a4: !!box && Math.round(Number(box[1])) === 595 && Math.round(Number(box[2])) === 842,
      montserrat: text.includes('Montserrat-ExtraBold'),
      playfair: text.includes('PlayfairDisplay-ExtraBold'),
      small: pdf.length < 400_000,
    }).toEqual({ isPdf: true, a4: true, montserrat: true, playfair: true, small: true })
  }, 20000)

  it('renders the plain invoice (no GSTIN) too', async () => {
    const plain: Config = { ...base, gst: { registered: false, sellerGstin: null, hsn: null, rateBp: null, invoicePrefix: 'VC', complete: false } }
    const pdf = await renderInvoicePdf(buildInvoiceData(order(), invoice, plain))
    expect(Buffer.from(pdf).toString('latin1').startsWith('%PDF-')).toBe(true)
  }, 20000)
})
