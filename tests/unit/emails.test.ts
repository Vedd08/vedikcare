import { describe, expect, it } from 'vitest'
import type { Config } from '../../server/config'
import { adminNewOrder, customerConfirmation, orderLinks, statusUpdate } from '../../server/emails'
import type { InvoiceRow, OrderRow } from '../../server/types'
import { DIRECTIONS_FOR_USE } from '../../src/content/site'

const cfg: Config = {
  paymentsMode: 'test',
  gst: { registered: true, sellerGstin: null, hsn: null, rateBp: 1800, invoicePrefix: null, complete: false },
  invoiceSeries: 'TEST',
  invoiceDraft: true,
  shipping: { status: 'set', paise: 0 }, // delivery is free
  codEnabled: false,
  whatsappEnabled: false,
  adminEmails: [],
  adminAlertEmails: [],
  contactEmails: [],
  mailFrom: 'x',
  siteUrl: 'http://localhost',
}
const order = {
  id: 'o1', order_no: 'VC-000013', public_token: 't', is_test: true, email: 'aarav@example.com', mobile: '9876543210', name: 'Aarav Shah',
  line1: 'B-204', line2: 'Vesu', landmark: '', pincode: '395007', city: 'Surat', state: 'Gujarat', state_code: '24', gstin: null, business_name: null,
  qty: 1, unit_price_paise: 223920, unit_mrp_paise: 279900, subtotal_paise: 223920, discount_paise: 55980, shipping_paise: 0, total_paise: 223920,
  currency: 'INR', courier: 'Delhivery', tracking_no: 'AWB1',
} as OrderRow
const invoice = { invoice_no: 'TEST/26-27/0010' } as InvoiceRow

describe('post-payment emails', () => {
  it('cash on delivery: the COD charge, "To pay on delivery" and the amount to keep ready', () => {
    const cod = { ...order, payment_status: 'cod', payment_method: 'cod', cod_fee_paise: 10000, total_paise: 233920 } as OrderRow
    const m = customerConfirmation(cod, invoice, cfg)
    expect(m.html).toContain('Cash on delivery charge')
    expect(m.html).toContain('To pay on delivery')
    expect(m.html).not.toContain('received your payment')
    expect(m.text).toContain('Cash on delivery: pay ₹2,339.20')
    const a = adminNewOrder(cod, invoice, cfg)
    expect(a.subject).toMatch(/^New COD order VC-000013/)
    expect(a.html).toContain('collect ₹2,339.20')
    // A delivered (collected) COD order reads as paid.
    expect(customerConfirmation({ ...cod, payment_status: 'paid' }, invoice, cfg).html).not.toContain('To pay on delivery')
  })

  it('show delivery as Free, never "To be confirmed"', () => {
    for (const m of [customerConfirmation(order, invoice, cfg), customerConfirmation(order, invoice, cfg, { resent: true })]) {
      expect(m.html).toMatch(/Delivery<\/td>[\s\S]*?Free/)
      expect(m.html).not.toMatch(/to be confirmed/i)
    }
    // An order placed before delivery became free shows what it paid.
    expect(customerConfirmation({ ...order, shipping_paise: 4900, total_paise: order.total_paise + 4900 }, invoice, cfg).html).toContain('₹49.00')
  })

  it('delivered email carries the pack directions verbatim', () => {
    const m = statusUpdate(order, 'delivered', cfg)
    for (const line of DIRECTIONS_FOR_USE) {
      expect(m.html).toContain(line.replace(/&/g, '&amp;'))
      expect(m.text).toContain(line)
    }
  })

  it('do not promise WhatsApp while it is disabled', () => {
    expect(customerConfirmation(order, invoice, cfg).html).not.toMatch(/whatsapp/i)
    expect(customerConfirmation(order, invoice, { ...cfg, whatsappEnabled: true }).html).toMatch(/WhatsApp/)
  })

  it('shipped email links to the courier only for an https tracking link', () => {
    const url = 'https://www.delhivery.com/track/package/AWB1'
    const m = statusUpdate({ ...order, tracking_url: url }, 'shipped', cfg)
    expect(m.html).toContain('Track your parcel on Delhivery')
    expect(m.html).toContain(url)
    expect(m.text).toContain(`Track your parcel: ${url}`)
    expect(statusUpdate({ ...order, tracking_url: 'javascript:alert(1)' }, 'shipped', cfg).html).not.toContain('Track your parcel')
    expect(statusUpdate({ ...order, tracking_url: null }, 'shipped', cfg).html).toContain('AWB1')
  })
})

describe('order number reminder (/track → "Email it to me")', () => {
  it('lists each order with its link', () => {
    const one = orderLinks([order], cfg)
    expect(one.subject).toBe('Your VedikCare order number: VC-000013')
    expect(one.html).toContain('http://localhost/order/t')
    expect(one.text).toContain('VC-000013')
    const two = orderLinks([order, { ...order, order_no: 'VC-000009', public_token: 'u' }], cfg)
    expect(two.subject).toBe('Your VedikCare orders: VC-000013, VC-000009')
    expect(two.html).toContain('http://localhost/order/u')
  })
})
