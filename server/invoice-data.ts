/**
 * Everything printed on the invoice, computed from the order, the invoice row and config: a GST tax
 * invoice for a registered seller, or a plain invoice without GST (GST_REGISTERED=false). Pure (no
 * I/O) so it is unit-tested; the PDF component only lays it out.
 */
import { site } from '../src/content/site.js'
import { stateCode } from '../src/shared/states.js'
import type { Config } from './config.js'
import { ratePct, splitInclusive, type GstSplit } from './gst.js'
import type { InvoiceRow, OrderRow } from './types.js'
import { amountInWords } from './words.js'

/** A value the CA still has to supply — rendered as a highlighted placeholder. */
export type Pending = { pending: string }
export type Cell = string | Pending
export const isPending = (c: Cell): c is Pending => typeof c !== 'string'

export type InvoiceData = {
  draft: boolean
  /** "Tax Invoice" (registered seller) or "Invoice" (no GSTIN: no GST charged) */
  title: 'Tax Invoice' | 'Invoice'
  invoiceNo: string
  invoiceDate: string
  orderNo: string
  paymentLine: string
  paymentRef: string
  placeOfSupply: string
  seller: { name: string; address: string; gstin: Cell; stateLine: string; fssai: string; email: Cell }
  billTo: { name: string; lines: string[]; contact: string; gstin: string }
  shipTo: { name: string; lines: string[]; contact: string }
  rows: {
    description: string
    detail?: string
    hsn: Cell
    qty: string
    mrp: string
    discount: string
    taxable: Cell
    gst: Cell
    total: string
  }[]
  totals: { label: Cell; value: Cell; strong?: boolean }[]
  amountInWords: string
  taxNote: string
  footerLeft: string[]
  footerContact: Cell[]
  /** Values to store on the invoice row (null while the rate is pending). */
  stored: { placeOfSupplyCode: string; rateBp: number | null; taxable: number | null; cgst: number | null; sgst: number | null; igst: number | null }
}

const n2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** "2,239.20" (no symbol, for table cells) */
export const amt = (paise: number) => n2.format(paise / 100)
/** "₹2,239.20" */
export const rs = (paise: number) => `₹${amt(paise)}`

const placeholder = (v: string) => /^\[.*\]$/.test(v.trim())
const maybe = (v: string | null, label: string): Cell => (v && !placeholder(v) ? v : { pending: label })

export function invoiceDate(iso: string) {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(iso))
}

const maskMobile = (m: string) => `+91 ${m.slice(0, 2)}XXX XX${m.slice(-3)}`

export function buildInvoiceData(order: OrderRow, invoice: InvoiceRow, config: Config): InvoiceData {
  if (!config.gst.registered) return plainInvoice(order, invoice, config)
  const rateBp = config.gst.rateBp
  const pos = order.state_code || stateCode(order.state) || ''
  const posLabel = `${order.state} (${pos})`
  const seller = site.company.marketedBy

  // GST: product and shipping are split separately (shipping GST treatment is a CA question —
  // until answered it follows the product rate). A coupon shown on the invoice is a discount at
  // the time of supply, so it reduces the product's taxable value (GST is on what was paid).
  const coupon = order.coupon_discount_paise ?? 0
  const productPaid = order.subtotal_paise - coupon
  const product: GstSplit | null = rateBp === null ? null : splitInclusive(productPaid, rateBp, pos)
  const ship: GstSplit | null = rateBp === null || order.shipping_paise === 0 ? null : splitInclusive(order.shipping_paise, rateBp, pos)
  // The COD charge is taxed like shipping (same CA question).
  const codFee = order.cod_fee_paise ?? 0
  const codGst: GstSplit | null = rateBp === null || codFee === 0 ? null : splitInclusive(codFee, rateBp, pos)
  const sum = (k: 'taxablePaise' | 'cgstPaise' | 'sgstPaise' | 'igstPaise') => (product ? product[k] + (ship ? ship[k] : 0) + (codGst ? codGst[k] : 0) : null)
  const cod = order.payment_method === 'cod'
  const taxable = sum('taxablePaise')
  const cgst = sum('cgstPaise')
  const sgst = sum('sgstPaise')
  const igst = sum('igstPaise')
  const intra = product?.intraState ?? pos === '24'

  const address = [order.line1, order.line2, order.landmark ? `Near ${order.landmark}` : '', `${order.city}, ${order.state} ${order.pincode}`].filter(Boolean)
  const rateCell: Cell = rateBp === null ? { pending: '[x]%' } : ratePct(rateBp)

  const rows: InvoiceData['rows'] = [
    {
      description: `${site.product.name} — Chocolate`,
      detail: coupon > 0 ? `Box of 28 sachets × 36 g (1,008 g) · coupon ${order.coupon_code}` : 'Box of 28 sachets × 36 g (1,008 g)',
      hsn: maybe(config.gst.hsn, '[HSN]'),
      qty: String(order.qty),
      mrp: amt(order.unit_mrp_paise * order.qty),
      discount: amt(order.discount_paise + coupon),
      taxable: product ? amt(product.taxablePaise) : { pending: '[calc]' },
      gst: rateCell,
      total: amt(productPaid),
    },
  ]
  if (order.shipping_paise > 0) {
    rows.push({
      description: 'Shipping',
      hsn: { pending: '[SAC]' },
      qty: '',
      mrp: '',
      discount: '',
      taxable: ship ? amt(ship.taxablePaise) : { pending: '[calc]' },
      gst: rateCell,
      total: amt(order.shipping_paise),
    })
  }
  if (codFee > 0) {
    rows.push({
      description: 'Cash on delivery charge',
      hsn: { pending: '[SAC]' },
      qty: '',
      mrp: '',
      discount: '',
      taxable: codGst ? amt(codGst.taxablePaise) : { pending: '[calc]' },
      gst: rateCell,
      total: amt(codFee),
    })
  }

  const calc = (v: number | null): Cell => (v === null ? { pending: '[calc]' } : rs(v))
  const taxLabel = (name: string, bp: number | null, pendingRate: string): Cell =>
    bp === null ? { pending: `${name} @ ${pendingRate}` } : `${name} @ ${ratePct(bp)}`
  const totals: InvoiceData['totals'] = [
    { label: 'MRP', value: rs(order.unit_mrp_paise * order.qty) },
    { label: `Discount (${Math.round((order.discount_paise / (order.unit_mrp_paise * order.qty)) * 100)}%)`, value: `− ${rs(order.discount_paise)}` },
    ...(coupon > 0 ? [{ label: `Coupon ${order.coupon_code}`, value: `− ${rs(coupon)}` }] : []),
    { label: 'Taxable value', value: calc(taxable) },
    ...(intra
      ? [
          { label: taxLabel('CGST', rateBp === null ? null : rateBp / 2, '[x/2]%'), value: calc(cgst) },
          { label: taxLabel('SGST', rateBp === null ? null : rateBp / 2, '[x/2]%'), value: calc(sgst) },
        ]
      : [{ label: taxLabel('IGST', rateBp, '[x]%'), value: calc(igst) }]),
    { label: 'Shipping', value: rs(order.shipping_paise) },
    ...(codFee > 0 ? [{ label: 'Cash on delivery charge', value: rs(codFee) }] : []),
    { label: cod && order.payment_status === 'cod' ? 'Total (pay on delivery)' : 'Total paid', value: rs(order.total_paise), strong: true },
  ]

  return {
    draft: invoice.is_draft,
    title: 'Tax Invoice',
    invoiceNo: invoice.invoice_no,
    invoiceDate: invoiceDate(invoice.issued_at),
    orderNo: order.order_no,
    paymentLine: cod ? 'Cash on delivery' : 'Prepaid · Razorpay',
    paymentRef: cod ? '—' : (order.razorpay_payment_id ?? '—'),
    placeOfSupply: posLabel,
    seller: {
      name: seller.name,
      address: seller.address,
      gstin: maybe(config.gst.sellerGstin, '[CLIENT GSTIN]'),
      stateLine: 'State: Gujarat (24)',
      fssai: `FSSAI Lic. No. ${seller.fssai}`,
      email: maybe(site.contact.email, '[CLIENT EMAIL]'),
    },
    billTo: {
      name: order.gstin && order.business_name ? order.business_name : order.name,
      lines: order.gstin ? [`Attn: ${order.name}`, ...address] : address,
      contact: `${maskMobile(order.mobile)} · ${order.email}`,
      gstin: order.gstin ? `Buyer GSTIN: ${order.gstin}` : 'Buyer GSTIN: — (unregistered)',
    },
    shipTo: { name: order.name, lines: address, contact: maskMobile(order.mobile) },
    rows,
    totals,
    amountInWords: amountInWords(order.total_paise),
    taxNote: 'Prices are inclusive of GST. Supply within Gujarat: CGST + SGST. Supply to other states: IGST at the full rate.',
    footerLeft: [
      'This is a computer-generated invoice and does not require a physical signature.',
      `Manufactured by ${site.company.manufacturedBy.name}, ${site.company.manufacturedBy.address} · FSSAI Lic. No. ${site.company.manufacturedBy.fssai}.`,
    ],
    footerContact: [maybe(site.contact.email, '[CLIENT EMAIL]'), maybe(site.contact.phone, '[PHONE / WHATSAPP]')],
    stored: { placeOfSupplyCode: pos, rateBp, taxable, cgst, sgst, igst },
  }
}

/**
 * The seller has no GSTIN (GST_REGISTERED=false): a plain invoice. No GST is charged, so there is no
 * taxable value, rate or CGST/SGST/IGST, and no buyer GSTIN (a business can't claim input credit).
 */
function plainInvoice(order: OrderRow, invoice: InvoiceRow, config: Config): InvoiceData {
  const pos = order.state_code || stateCode(order.state) || ''
  const seller = site.company.marketedBy
  const coupon = order.coupon_discount_paise ?? 0
  const codFee = order.cod_fee_paise ?? 0
  const cod = order.payment_method === 'cod'
  const address = [order.line1, order.line2, order.landmark ? `Near ${order.landmark}` : '', `${order.city}, ${order.state} ${order.pincode}`].filter(Boolean)
  const extra = (description: string, paise: number) => ({ description, hsn: '—', qty: '', mrp: '', discount: '', taxable: '—', gst: '—', total: amt(paise) })

  return {
    draft: invoice.is_draft,
    title: 'Invoice',
    invoiceNo: invoice.invoice_no,
    invoiceDate: invoiceDate(invoice.issued_at),
    orderNo: order.order_no,
    paymentLine: cod ? 'Cash on delivery' : 'Prepaid · Razorpay',
    paymentRef: cod ? '—' : (order.razorpay_payment_id ?? '—'),
    placeOfSupply: `${order.state} (${pos})`,
    seller: {
      name: seller.name,
      address: seller.address,
      gstin: 'Not registered',
      stateLine: 'State: Gujarat (24)',
      fssai: `FSSAI Lic. No. ${seller.fssai}`,
      email: maybe(site.contact.email, '[CLIENT EMAIL]'),
    },
    billTo: { name: order.name, lines: address, contact: `${maskMobile(order.mobile)} · ${order.email}`, gstin: '' },
    shipTo: { name: order.name, lines: address, contact: maskMobile(order.mobile) },
    rows: [
      {
        description: `${site.product.name} — Chocolate`,
        detail: coupon > 0 ? `Box of 28 sachets × 36 g (1,008 g) · coupon ${order.coupon_code}` : 'Box of 28 sachets × 36 g (1,008 g)',
        hsn: config.gst.hsn ?? '—',
        qty: String(order.qty),
        mrp: amt(order.unit_mrp_paise * order.qty),
        discount: amt(order.discount_paise + coupon),
        taxable: '—',
        gst: '—',
        total: amt(order.subtotal_paise - coupon),
      },
      ...(order.shipping_paise > 0 ? [extra('Shipping', order.shipping_paise)] : []),
      ...(codFee > 0 ? [extra('Cash on delivery charge', codFee)] : []),
    ],
    totals: [
      { label: 'MRP', value: rs(order.unit_mrp_paise * order.qty) },
      { label: `Discount (${Math.round((order.discount_paise / (order.unit_mrp_paise * order.qty)) * 100)}%)`, value: `− ${rs(order.discount_paise)}` },
      ...(coupon > 0 ? [{ label: `Coupon ${order.coupon_code}`, value: `− ${rs(coupon)}` }] : []),
      { label: 'Shipping', value: rs(order.shipping_paise) },
      ...(codFee > 0 ? [{ label: 'Cash on delivery charge', value: rs(codFee) }] : []),
      { label: cod && order.payment_status === 'cod' ? 'Total (pay on delivery)' : 'Total paid', value: rs(order.total_paise), strong: true },
    ],
    amountInWords: amountInWords(order.total_paise),
    taxNote: 'The seller is not registered under GST, so no GST is charged on this invoice.',
    footerLeft: [
      'This is a computer-generated invoice and does not require a physical signature.',
      `Manufactured by ${site.company.manufacturedBy.name}, ${site.company.manufacturedBy.address} · FSSAI Lic. No. ${site.company.manufacturedBy.fssai}.`,
    ],
    footerContact: [maybe(site.contact.email, '[CLIENT EMAIL]'), maybe(site.contact.phone, '[PHONE / WHATSAPP]')],
    stored: { placeOfSupplyCode: pos, rateBp: null, taxable: null, cgst: null, sgst: null, igst: null },
  }
}
