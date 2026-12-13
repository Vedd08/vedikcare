import { describe, expect, it } from 'vitest'
import { normalizeOrderNo, parseOrderRef } from '../../routes/order/lookup'
import { groupByEmail } from '../../routes/order/remind'
import { summarize, type DashRow } from '../../server/admin-dashboard'
import type { Config } from '../../server/config'
import { buildInvoiceData } from '../../server/invoice-data'
import type { InvoiceRow, OrderRow } from '../../server/types'
import { couponDiscountPaise, describeCoupon, normalizeCode } from '../../src/shared/coupons'
import { computeTotals } from '../../src/shared/pricing'
import { couponInputSchema, offerInputSchema } from '../../src/shared/promos'

const pct = (value: number, cap: number | null = null, min = 0) => ({ kind: 'percent' as const, value, maxDiscountPaise: cap, minOrderPaise: min })
const flat = (paise: number, min = 0) => ({ kind: 'flat' as const, value: paise, maxDiscountPaise: null, minOrderPaise: min })

describe('coupon discount', () => {
  it('percent: rounds down to the paisa and respects the cap', () => {
    expect(couponDiscountPaise(pct(20), 223920)).toBe(44784)
    expect(couponDiscountPaise(pct(15), 223921)).toBe(33588) // 33588.15 → 33588
    expect(couponDiscountPaise(pct(20, 30000), 223920)).toBe(30000)
  })

  it('flat: never more than the subtotal, and the total never drops under ₹1', () => {
    expect(couponDiscountPaise(flat(20000), 223920)).toBe(20000)
    expect(couponDiscountPaise(flat(500000), 223920)).toBe(223820) // leaves ₹1.00
    expect(couponDiscountPaise(flat(500000), 223920, 4900)).toBe(223920) // shipping covers the ₹1
  })

  it('normalises codes and describes them', () => {
    expect(normalizeCode('  diwali-20 ')).toBe('DIWALI20')
    expect(describeCoupon(pct(20, 30000, 200000))).toBe('20% off (up to ₹300) on orders over ₹2,000')
    expect(describeCoupon(flat(15000))).toBe('₹150 off')
  })

  it('totals subtract the coupon from the subtotal, shipping untouched', () => {
    const t = computeTotals(2, { status: 'set', paise: 4900 }, 44784)
    expect(t).toMatchObject({ subtotalPaise: 447840, couponDiscountPaise: 44784, shippingPaise: 4900, totalPaise: 447840 - 44784 + 4900 })
    expect(() => computeTotals(1, { status: 'set', paise: 0 }, -1)).toThrow()
  })
})

describe('admin coupon / offer input', () => {
  it('accepts a valid coupon and normalises the code', () => {
    const r = couponInputSchema.safeParse({ code: 'diwali 20', kind: 'percent', value: 20, maxDiscountPaise: 30000, minOrderPaise: 0, startsAt: null, endsAt: null, usageLimit: null, oncePerCustomer: true, active: true })
    expect(r.success && r.data.code).toBe('DIWALI20')
  })

  it('rejects percent over 90, bad codes and an end before the start', () => {
    const base = { code: 'SAVE10', kind: 'percent', value: 10, startsAt: null, endsAt: null }
    expect(couponInputSchema.safeParse({ ...base, value: 95 }).success).toBe(false)
    expect(couponInputSchema.safeParse({ ...base, code: 'AB' }).success).toBe(false)
    expect(couponInputSchema.safeParse({ ...base, startsAt: '2026-12-10T00:00:00Z', endsAt: '2026-12-01T00:00:00Z' }).success).toBe(false)
  })

  it('offers need a title and a known theme', () => {
    expect(offerInputSchema.safeParse({ kind: 'festive', theme: 'diwali', title: 'Light up Diwali' }).success).toBe(true)
    expect(offerInputSchema.safeParse({ kind: 'festive', theme: 'neon', title: 'X1' }).success).toBe(false)
    expect(offerInputSchema.safeParse({ kind: 'offer', theme: 'gold', title: '' }).success).toBe(false)
  })
})

describe('invoice with a coupon', () => {
  const cfg = { gst: { registered: true, sellerGstin: null, hsn: null, rateBp: 1800, invoicePrefix: null, complete: false }, shipping: { status: 'set', paise: 0 } } as unknown as Config
  const order = {
    id: 'o1', order_no: 'VC-000200', public_token: 't', is_test: true, email: 'a@example.com', mobile: '9876543210', name: 'Aarav Shah',
    line1: 'B-204', line2: 'Vesu', landmark: '', pincode: '395007', city: 'Surat', state: 'Gujarat', state_code: '24', gstin: null, business_name: null,
    qty: 1, unit_price_paise: 223920, unit_mrp_paise: 279900, subtotal_paise: 223920, discount_paise: 55980, shipping_paise: 0,
    coupon_code: 'DIWALI20', coupon_discount_paise: 44784, total_paise: 179136, currency: 'INR', razorpay_payment_id: 'pay_x',
  } as OrderRow
  const invoice = { invoice_no: 'TEST/26-27/0200', is_draft: true, issued_at: '2026-12-07T05:00:00Z' } as InvoiceRow

  it('GST is charged on what was paid (subtotal − coupon), and the coupon is a line', () => {
    const d = buildInvoiceData(order, invoice, cfg)
    expect(d.totals.map((t) => t.label)).toContain('Coupon DIWALI20')
    expect(d.stored.taxable).toBe(151810)
    expect((d.stored.taxable ?? 0) + (d.stored.cgst ?? 0) + (d.stored.sgst ?? 0)).toBe(179136)
    expect(d.rows[0].total).toBe('1,791.36')
    expect(d.rows[0].discount).toBe('1,007.64') // 559.80 MRP discount + 447.84 coupon
  })
})

describe('order lookup', () => {
  it('normalises what customers type', () => {
    expect(normalizeOrderNo('VC-000321')).toBe('VC-000321')
    expect(normalizeOrderNo('vc 321')).toBe('VC-000321')
    expect(normalizeOrderNo('#321')).toBe('VC-000321')
    expect(normalizeOrderNo('abc')).toBe('')
  })

  it('reads what was typed in the "Order number" box', () => {
    expect(parseOrderRef('vc-000018')).toEqual({ kind: 'order', orderNo: 'VC-000018' })
    expect(parseOrderRef('# 18')).toEqual({ kind: 'order', orderNo: 'VC-000018' })
    expect(parseOrderRef('VC000018')).toEqual({ kind: 'order', orderNo: 'VC-000018' })
    // The courier tracking number works too.
    expect(parseOrderRef('sf47123028257')).toEqual({ kind: 'tracking', trackingNo: 'SF47123028257' })
    // A mobile number in the wrong box gets its own message.
    expect(parseOrderRef('98765 43210')).toEqual({ kind: 'mobile' })
    expect(parseOrderRef('+91 9876543210')).toEqual({ kind: 'mobile' })
    expect(parseOrderRef('hello')).toEqual({ kind: 'invalid' })
    expect(parseOrderRef('')).toEqual({ kind: 'invalid' })
  })

  it('"email my order number": each address gets only its own orders', () => {
    const o = (order_no: string, email: string) => ({ order_no, email, created_at: '2026-12-13T10:00:00Z', total_paise: 1, public_token: order_no, name: 'A', is_test: false })
    const groups = groupByEmail([o('VC-000003', 'a@x.in'), o('VC-000002', 'b@x.in'), o('VC-000001', 'a@x.in')])
    expect(groups.map(([e, os]) => [e, os.map((x) => x.order_no)])).toEqual([
      ['a@x.in', ['VC-000003', 'VC-000001']],
      ['b@x.in', ['VC-000002']],
    ])
  })
})

describe('dashboard summary', () => {
  // 7 Dec 2026, 18:00 IST
  const now = Date.parse('2026-12-07T12:30:00Z')
  let n = 0
  const row = (o: Partial<DashRow>): DashRow => ({
    id: `id${++n}`, order_no: `VC-${n}`, created_at: o.paid_at ?? '2026-12-07T05:00:00Z', paid_at: null, payment_status: 'paid', fulfilment_status: 'new',
    qty: 1, total_paise: 223920, refunded_paise: 0, coupon_code: null, coupon_discount_paise: 0, state: 'Gujarat', city: 'Surat', name: 'A', email: `c${n}@x.in`,
    payment_method: 'upi', needs_review: false, public_token: 't', ...o,
  })
  const rows = [
    row({ paid_at: '2026-12-07T05:00:00Z' }), // today
    row({ paid_at: '2026-12-06T20:00:00Z', email: 'c1@x.in', coupon_code: 'DIWALI20', coupon_discount_paise: 44784, total_paise: 179136, state: 'Maharashtra', payment_method: 'card' }), // 7 Dec 01:30 IST → today
    row({ paid_at: '2026-12-02T10:00:00Z', qty: 2, total_paise: 447840, refunded_paise: 100000, payment_status: 'partially_refunded', fulfilment_status: 'shipped' }),
    row({ paid_at: '2026-11-28T10:00:00Z' }), // previous 7-day period
    row({ payment_status: 'abandoned', created_at: '2026-12-05T10:00:00Z' }),
    row({ payment_status: 'cod', payment_method: 'cod', created_at: '2026-12-07T08:00:00Z', total_paise: 233920 }), // COD placed today
    row({ payment_status: 'cod', payment_method: 'cod', created_at: '2026-12-06T08:00:00Z' }), // COD placed yesterday
  ]
  const d = summarize(rows, 7, now)

  it('buckets by IST day and nets refunds', () => {
    expect(d.from).toBe('2026-12-01')
    expect(d.to).toBe('2026-12-07')
    expect(d.series).toHaveLength(7)
    expect(d.series.at(-1)).toEqual({ date: '2026-12-07', revenuePaise: 223920 + 179136, orders: 2 })
    expect(d.series[1]).toEqual({ date: '2026-12-02', revenuePaise: 347840, orders: 1 })
    // COD orders placed today count as orders; their cash is still to collect.
    expect(d.today).toEqual({ orders: 3, revenuePaise: 403056, codOrders: 1, codToCollectPaise: 233920 })
  })

  it('KPIs compare with the previous period', () => {
    expect(d.kpis.paidOrders).toEqual({ value: 3, previous: 1 })
    expect(d.kpis.netRevenuePaise.value).toBe(223920 + 179136 + 347840)
    expect(d.kpis.boxes.value).toBe(4)
    expect(d.kpis.refundsPaise.value).toBe(100000)
    expect(d.kpis.couponDiscountPaise.value).toBe(44784)
    expect(d.kpis.customers.value).toBe(2) // c1 ordered twice
    expect(d.repeatCustomers).toBe(1)
    expect(d.attention.abandonedInRange).toBe(1)
  })

  it('groups coupons, states and methods', () => {
    expect(d.coupons).toEqual([{ code: 'DIWALI20', orders: 1, discountPaise: 44784, revenuePaise: 179136 }])
    expect(d.states[0].state).toBe('Gujarat')
    expect(d.methods.find((m) => m.method === 'card')?.orders).toBe(1)
    expect(d.pipeline).toEqual({ new: 5, packed: 0, shipped: 0, delivered: 0 }) // 3 paid + 2 COD; partially refunded isn't "paid"
  })
})
