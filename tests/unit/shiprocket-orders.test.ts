import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { POST as courierWebhook } from '../../routes/courier/webhook'
import { resetShiprocketCache, type ShiprocketConfig } from '../../server/shiprocket'
import { autoSendDue, istDateTime, istToIso, parseCourierEvent, sendOrderToShiprocket, shiprocketOrderBody, stageFor, trackingUrlFor } from '../../server/shiprocket-orders'
import type { OrderRow } from '../../server/types'

const cfg: ShiprocketConfig = { email: 'api@example.com', password: 'pw', pickupPincode: '395007', boxKg: 1.3, box: { l: 26, b: 20, h: 12 }, pick: 'recommended', pickupLocation: 'Surat Warehouse', sendOrders: 'live', autoShip: false }
const gst = { gst: { sellerGstin: null, hsn: '21069099', rateBp: 1800, invoicePrefix: null, complete: false } }

const order = {
  id: '00000000-0000-0000-0000-000000000001',
  order_no: 'VC-000042',
  is_test: false,
  email: 'asha@example.com',
  mobile: '9876543210',
  name: 'Asha  Kumari Patel',
  line1: '12, Shanti Nagar',
  line2: 'Adajan',
  landmark: 'Star Bazaar',
  pincode: '395009',
  city: 'Surat',
  state: 'Gujarat',
  gstin: null,
  qty: 2,
  unit_price_paise: 223920,
  subtotal_paise: 447840,
  coupon_discount_paise: 20000,
  shipping_paise: 13600,
  cod_fee_paise: 0,
  total_paise: 441440,
  payment_status: 'paid',
  payment_method: 'upi',
  paid_at: '2026-12-09T08:35:00.000Z',
  created_at: '2026-12-09T08:30:00.000Z',
  shiprocket_at: null,
} as unknown as OrderRow

beforeEach(() => resetShiprocketCache())

describe('which orders go to Shiprocket automatically', () => {
  const now = Date.parse('2026-12-09T10:00:00Z')
  it('sends recent paid real orders', () => {
    expect(autoSendDue(order, cfg, now)).toBe(true)
  })
  it('skips test orders unless SHIPROCKET_SEND_ORDERS=all, and everything when off', () => {
    const test = { ...order, is_test: true }
    expect(autoSendDue(test, cfg, now)).toBe(false)
    expect(autoSendDue(test, { ...cfg, sendOrders: 'all' }, now)).toBe(true)
    expect(autoSendDue(order, { ...cfg, sendOrders: 'off' }, now)).toBe(false)
    expect(autoSendDue(order, null, now)).toBe(false)
  })
  it('sends recent cash-on-delivery orders (counted from when they were placed)', () => {
    const cod = { ...order, payment_status: 'cod' as const, paid_at: null }
    expect(autoSendDue(cod, cfg, now)).toBe(true)
    expect(autoSendDue({ ...cod, created_at: '2026-12-01T09:00:00Z' }, cfg, now)).toBe(false)
  })
  it('skips unpaid, already-sent and old orders', () => {
    expect(autoSendDue({ ...order, payment_status: 'refunded' }, cfg, now)).toBe(false)
    expect(autoSendDue({ ...order, shiprocket_at: '2026-12-09T09:00:00Z' }, cfg, now)).toBe(false)
    expect(autoSendDue({ ...order, paid_at: '2026-12-01T09:00:00Z' }, cfg, now)).toBe(false)
  })
})

describe('the Shiprocket order', () => {
  it('formats the order date in IST', () => {
    expect(istDateTime('2026-12-09T08:35:00.000Z')).toBe('2026-12-09 14:05')
  })

  it('carries the customer, the item, the amounts and the parcel size', () => {
    const body = shiprocketOrderBody(order, cfg, gst, { invoice_no: 'TEST/26-27/0042' })
    expect(body).toMatchObject({
      order_id: 'VC-000042',
      order_date: '2026-12-09 14:05',
      pickup_location: 'Surat Warehouse',
      billing_customer_name: 'Asha',
      billing_last_name: 'Kumari Patel',
      billing_address: '12, Shanti Nagar',
      billing_address_2: 'Adajan, Near Star Bazaar',
      billing_pincode: 395009,
      billing_phone: 9876543210,
      billing_country: 'India',
      shipping_is_billing: true,
      payment_method: 'Prepaid',
      shipping_charges: 136,
      total_discount: 200,
      sub_total: 4478.4,
      length: 26,
      breadth: 20,
      height: 24,
      weight: 2.6,
      invoice_number: 'TEST/26-27/0042',
    })
    expect(body.order_items).toEqual([{ name: expect.stringContaining('28 sachets'), sku: 'VC-CHOC-28', units: 2, selling_price: 2239.2, tax: 18, hsn: 21069099 }])
    expect(body).not.toHaveProperty('customer_gstin')
    expect(body).not.toHaveProperty('transaction_charges')
  })

  it('a COD order: Shiprocket total (what the courier collects) equals our total', () => {
    const cod = { ...order, payment_status: 'cod', payment_method: 'cod', cod_fee_paise: 20000, total_paise: 461440 } as OrderRow
    const body = shiprocketOrderBody(cod, cfg, gst, null)
    expect(body).toMatchObject({ payment_method: 'COD', transaction_charges: 200 })
    const srTotal = body.sub_total + body.shipping_charges + (body.transaction_charges ?? 0) - (body.total_discount ?? 0)
    expect(Math.round(srTotal * 100)).toBe(cod.total_paise)
  })

  it('leaves out tax and HSN while the CA has not given them', () => {
    const body = shiprocketOrderBody(order, cfg, { gst: { ...gst.gst, hsn: null, rateBp: null } }, null)
    expect(body.order_items[0]).not.toHaveProperty('tax')
    expect(body.order_items[0]).not.toHaveProperty('hsn')
    expect(body).not.toHaveProperty('invoice_number')
  })

  it('throws with Shiprocket’s reason when it refuses the order (nothing is saved)', async () => {
    const replies = [
      new Response(JSON.stringify({ token: 'tok' }), { status: 200 }),
      new Response(JSON.stringify({ message: 'Oops! Invalid Data.', errors: { pickup_location: ['Wrong Pickup location entered.'] }, status_code: 422 }), { status: 422 }),
    ]
    const calls: string[] = []
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? 'GET'} ${url}`)
      return replies.shift()!
    }) as typeof fetch
    await expect(sendOrderToShiprocket(order, null, gst, 'system', undefined, { cfg, fetchImpl })).rejects.toThrow(/422.*Wrong Pickup location/)
    expect(calls[1]).toMatch(/^POST .*\/orders\/create\/adhoc$/)
  })

  it('does nothing when Shiprocket is off, the order is already there, or it is not paid', async () => {
    const fetchImpl = (async () => {
      throw new Error('no calls expected')
    }) as typeof fetch
    expect(await sendOrderToShiprocket(order, null, gst, 'system', undefined, { cfg: null, fetchImpl })).toBe('off')
    expect(await sendOrderToShiprocket({ ...order, shiprocket_at: '2026-12-09T09:00:00Z' }, null, gst, 'system', undefined, { cfg, fetchImpl })).toBe('already_sent')
    expect(await sendOrderToShiprocket({ ...order, payment_status: 'created' }, null, gst, 'system', undefined, { cfg, fetchImpl })).toBe('not_paid')
    expect(await sendOrderToShiprocket({ ...order, payment_status: 'refunded' }, null, gst, 'system', undefined, { cfg, fetchImpl })).toBe('not_paid')
  })
})

describe('tracking webhook events', () => {
  /** Shaped like the sample body in Shiprocket's webhook docs (scans trimmed). */
  const sample = {
    awb: '19041424751540',
    courier_name: 'Delhivery Surface',
    current_status: 'IN TRANSIT',
    current_status_id: 20,
    shipment_status: 'IN TRANSIT',
    shipment_status_id: 18,
    current_timestamp: '23 05 2023 11:43:52',
    order_id: 'VC-000042',
    sr_order_id: 348456385,
    awb_assigned_date: '2023-05-19 11:59:16',
    pickup_scheduled_date: '2023-05-19 11:59:17',
    etd: '2023-05-23 15:40:19',
    scans: [],
  }

  it('reads IST times in both of Shiprocket’s formats', () => {
    expect(istToIso('23 05 2023 11:43:52')).toBe('2023-05-23T06:13:52.000Z')
    expect(istToIso('2023-05-23 15:40:19')).toBe('2023-05-23T10:10:19.000Z')
    expect(istToIso('soon')).toBeNull()
    expect(istToIso(undefined)).toBeNull()
  })

  it('parses the sample event', () => {
    expect(parseCourierEvent(sample)).toEqual({
      awb: '19041424751540',
      courierName: 'Delhivery Surface',
      status: 'IN TRANSIT',
      statusAt: '2023-05-23T06:13:52.000Z',
      etd: '2023-05-23T10:10:19.000Z',
      srOrderId: 348456385,
      channelOrderId: 'VC-000042',
    })
  })

  it('ignores a body without a status (Shiprocket’s test ping)', () => {
    expect(parseCourierEvent({})).toBeNull()
    expect(parseCourierEvent(null)).toBeNull()
    expect(parseCourierEvent('hello')).toBeNull()
  })

  it('maps courier statuses onto our steps', () => {
    for (const s of ['AWB ASSIGNED', 'PICKUP SCHEDULED', 'MANIFEST GENERATED', 'OUT FOR PICKUP']) expect(stageFor(s)).toBe('packed')
    for (const s of ['PICKED UP', 'SHIPPED', 'IN TRANSIT', 'OUT FOR DELIVERY', 'REACHED AT DESTINATION HUB']) expect(stageFor(s)).toBe('shipped')
    expect(stageFor('DELIVERED')).toBe('delivered')
    for (const s of ['RTO INITIATED', 'RTO DELIVERED', 'CANCELED', 'LOST', 'UNDELIVERED', 'DAMAGED']) expect(stageFor(s)).toBe('problem')
    expect(stageFor('NEW')).toBeNull()
  })

  it('links to Shiprocket’s tracking page', () => {
    expect(trackingUrlFor('19041424751540')).toBe('https://shiprocket.co/tracking/19041424751540')
  })
})

describe('POST /api/courier/webhook', () => {
  const req = (body: unknown, key?: string) =>
    new Request('http://localhost/api/courier/webhook', { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { 'x-api-key': key } : {}) }, body: JSON.stringify(body) })
  afterEach(() => {
    delete process.env.SHIPROCKET_WEBHOOK_TOKEN
  })

  it('is off until SHIPROCKET_WEBHOOK_TOKEN is set', async () => {
    expect((await courierWebhook(req({}, 'x'))).status).toBe(404)
  })

  it('rejects a missing or wrong token', async () => {
    process.env.SHIPROCKET_WEBHOOK_TOKEN = 'right-token'
    expect((await courierWebhook(req({ current_status: 'DELIVERED' }))).status).toBe(401)
    expect((await courierWebhook(req({ current_status: 'DELIVERED' }, 'wrong'))).status).toBe(401)
  })

  it('answers 200 to Shiprocket’s test ping', async () => {
    process.env.SHIPROCKET_WEBHOOK_TOKEN = 'right-token'
    const res = await courierWebhook(req({}, 'right-token'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, ignored: 'no status' })
  })
})
