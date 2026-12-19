import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { POST as shadowfaxWebhook } from '../../routes/courier/shadowfax'
import { stageFor } from '../../server/courier'
import {
  autoBookDue,
  awbFrom,
  billedKg,
  bookable,
  errorText,
  latestEvent,
  parseTracked,
  parseShadowfaxEvent,
  placeShadowfaxOrder,
  quoteShadowfax,
  resetShadowfaxCache,
  shadowfaxConfig,
  shadowfaxLabel,
  shadowfaxLabelPdf,
  shadowfaxOrderBody,
  shadowfaxStatus,
  shadowfaxTrackingUrl,
  type ShadowfaxConfig,
} from '../../server/shadowfax'
import type { OrderRow } from '../../server/types'

const env = {
  SHADOWFAX_TOKEN: 'tok',
  SHADOWFAX_PICKUP_PINCODE: '395007',
  SHADOWFAX_PICKUP_ADDRESS: 'FL-602, Swarnvilla-1, Vesu',
  SHADOWFAX_PICKUP_CITY: 'Surat',
  SHADOWFAX_PICKUP_PHONE: '+91 98765 43210',
}
const cfg = shadowfaxConfig(env)!
const gst = { gst: { registered: true, sellerGstin: null, hsn: '21069099', rateBp: 1800, invoicePrefix: null, complete: false } }

const order = {
  id: '00000000-0000-0000-0000-000000000001',
  order_no: 'VC-000042',
  is_test: false,
  email: 'asha@example.com',
  mobile: '9876543210',
  name: 'Asha Kumari Patel',
  line1: '12, Shanti Nagar',
  line2: 'Adajan',
  landmark: 'Star Bazaar',
  pincode: '560034',
  city: 'Bangalore',
  state: 'Karnataka',
  qty: 2,
  unit_price_paise: 223920,
  subtotal_paise: 447840,
  coupon_discount_paise: 20000,
  shipping_paise: 13600,
  cod_fee_paise: 0,
  total_paise: 441440,
  payment_status: 'paid',
  payment_method: 'upi',
  fulfilment_status: 'new',
  tracking_no: null,
  paid_at: '2026-12-09T08:35:00.000Z',
  created_at: '2026-12-09T08:30:00.000Z',
} as unknown as OrderRow

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown }
function fake(replies: Record<string, { status?: number; body: unknown }>) {
  const calls: Call[] = []
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method ?? 'GET', headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) : null })
    const key = Object.keys(replies).find((k) => url.includes(k))
    if (!key) throw new Error(`unexpected ${url}`)
    const r = replies[key]
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200 })
  }) as unknown as typeof fetch
  return { calls, fetchImpl }
}

beforeEach(() => resetShadowfaxCache())

describe('config', () => {
  it('is off without a token', () => {
    expect(shadowfaxConfig({})).toBeNull()
    expect(shadowfaxConfig({ SHADOWFAX_TOKEN: '  ' })).toBeNull()
  })

  it('defaults to the staging server and cleans up the phone number', () => {
    expect(cfg).toMatchObject({ env: 'staging', service: 'Regular', boxKg: 1.3, pickup: { phone: '9876543210', name: 'VedikCare', pincode: '395007' } })
    expect(shadowfaxConfig({ ...env, SHADOWFAX_ENV: 'production', SHADOWFAX_SERVICE: 'surface' })).toMatchObject({ env: 'production', service: 'Surface' })
  })

  it('refuses a half-set-up warehouse', () => {
    expect(() => shadowfaxConfig({ ...env, SHADOWFAX_PICKUP_PINCODE: '3950' })).toThrow(/PINCODE/)
    expect(() => shadowfaxConfig({ ...env, SHADOWFAX_PICKUP_PHONE: '12345' })).toThrow(/PHONE/)
    expect(() => shadowfaxConfig({ ...env, SHADOWFAX_PICKUP_CITY: '' })).toThrow(/CITY/)
    expect(() => shadowfaxConfig({ ...env, SHADOWFAX_ENV: 'live' })).toThrow(/SHADOWFAX_ENV/)
  })

  it('bills the larger of actual and volumetric weight', () => {
    expect(billedKg(cfg, 1)).toEqual({ actual: 1.3, volumetric: 1.25, billed: 1.3 })
    expect(billedKg({ boxKg: 0.5, box: { l: 30, b: 30, h: 30 } }, 2)).toEqual({ actual: 1, volumetric: 10.8, billed: 10.8 })
  })
})

describe('rate at checkout', () => {
  const svc = (code: number, services: string[]) => ({ body: [{ code, services }] })

  it('charges shipping + GST rounded up, with the token header, on the staging server', async () => {
    const { calls, fetchImpl } = fake({ serviceability: svc(560034, ['Regular', 'Surface']), rate_calculator: { body: { message: 'Success', zone: 'CD', shipping_rate: '59.00', gst: '10.62' } } })
    const r = await quoteShadowfax('560034', 1, { cfg, fetchImpl })
    expect(r).toEqual({ status: 'ok', quote: { paise: 7000, courierName: 'Shadowfax', etdDays: null, etdDate: null, cod: true } })
    expect(calls[0].url).toBe('https://dale.staging.shadowfax.in/api/v1/clients/serviceability/?service=customer_delivery&pincodes=560034')
    expect(calls[0].headers.authorization).toBe('Token tok')
    expect(calls[1].body).toEqual({ origin_pincode: 395007, destination_pincode: 560034, weight: 1.3, service: 'forward' })
  })

  it('says not serviceable when the pincode lacks the account tier or there is no rate', async () => {
    const a = fake({ serviceability: svc(560034, ['Surface']), rate_calculator: { body: { message: 'Success', shipping_rate: '59.00', gst: '10.62' } } })
    expect(await quoteShadowfax('560034', 1, { cfg, fetchImpl: a.fetchImpl })).toEqual({ status: 'not_serviceable' })
    resetShadowfaxCache()
    const b = fake({ serviceability: svc(560034, ['Regular']), rate_calculator: { body: { message: 'Rate not available for this origin and destination', shipping_rate: null, gst: null } } })
    expect(await quoteShadowfax('560034', 1, { cfg, fetchImpl: b.fetchImpl })).toEqual({ status: 'not_serviceable' })
  })

  it('is unavailable (and not cached) when Shadowfax errors', async () => {
    const a = fake({ serviceability: svc(560034, ['Regular']), rate_calculator: { status: 503, body: { message: 'Unable to fetch rates. Please try again.' } } })
    expect(await quoteShadowfax('560034', 1, { cfg, fetchImpl: a.fetchImpl })).toEqual({ status: 'unavailable' })
    const b = fake({ serviceability: svc(560034, ['Regular']), rate_calculator: { body: { message: 'Success', shipping_rate: '59.00', gst: '0' } } })
    expect((await quoteShadowfax('560034', 1, { cfg, fetchImpl: b.fetchImpl })).status).toBe('ok')
  })
})

describe('booking', () => {
  it('builds a warehouse-pickup order that returns to the warehouse', () => {
    const body = shadowfaxOrderBody(order, cfg, gst, { invoice_no: 'TEST/000042' })
    expect(body.order_details).toEqual({
      client_order_id: 'VC-000042',
      product_value: 4278.4,
      total_amount: 4414.4,
      payment_mode: 'prepaid',
      cod_amount: 0,
      actual_weight: 2.6,
      volumetric_weight: 2.5,
      order_service: 'Regular',
    })
    expect(body.customer_details).toEqual({ name: 'Asha Kumari Patel', contact: '9876543210', address_line_1: '12, Shanti Nagar, Adajan, Near Star Bazaar', city: 'Bangalore', state: 'Karnataka', pincode: 560034 })
    // A rider collects from our address ('warehouse' left Shadowfax with no pickup address: VC-000018/20).
    expect(body.pickup_details).toEqual({ pickup_type: 'seller', name: 'VedikCare', contact: '9876543210', address_line_1: 'FL-602, Swarnvilla-1, Vesu', city: 'Surat', pincode: 395007 })
    expect(body.return_details).toMatchObject({ return_type: 'seller', name: 'VedikCare', contact: '9876543210', pincode: 395007 })
    expect(body.product_details[0]).toMatchObject({ sku_id: 'VC-CHOC-28', price: 2239.2, hsn_code: '21069099', invoice_no: 'TEST/000042', additional_details: { quantity: 2 } })
  })

  it('has the rider collect the full total on cash on delivery', () => {
    const cod = { ...order, payment_method: 'cod', payment_status: 'cod', cod_fee_paise: 20000, total_paise: 461440 } as OrderRow
    expect(shadowfaxOrderBody(cod, cfg, gst, null).order_details).toMatchObject({ payment_mode: 'cod', cod_amount: 4614.4, product_value: 4278.4 })
  })

  it('reads the AWB on success, and on a replayed order number', async () => {
    const ok = fake({ '/v3/clients/orders/': { body: { message: 'Success', data: { id: 4737896, awb_number: 'SF123', promised_delivery_date: '2026-12-12T18:30:00Z' }, errors: null } } })
    expect(await placeShadowfaxOrder(order, cfg, gst, null, ok.fetchImpl)).toEqual({ awb: 'SF123', etd: '2026-12-12T18:30:00.000Z', shadowfaxId: '4737896' })
    const dup = fake({ '/v3/clients/orders/': { body: { message: 'Failure', errors: 'Order for COID : VC-000042 is already created with AWB : SF123', COID: 'VC-000042', AWB: 'SF123' } } })
    expect(await placeShadowfaxOrder(order, cfg, gst, null, dup.fetchImpl)).toEqual({ awb: 'SF123', etd: null, shadowfaxId: null, replay: true })
    const dupUrl = fake({ '/v3/clients/orders/': { body: { message: 'Failure', COID: 'VC-000042', AWB: 'http://tracker.shadowfax.in/#/awb/SF47123028257' } } })
    expect((await placeShadowfaxOrder(order, cfg, gst, null, dupUrl.fetchImpl)).awb).toBe('SF47123028257')
  })

  it('SHADOWFAX_PICKUP_TYPE=warehouse keeps the warehouse model', () => {
    const wh = shadowfaxConfig({ ...env, SHADOWFAX_PICKUP_TYPE: 'warehouse' })!
    expect(shadowfaxOrderBody(order, wh, gst, null).pickup_details.pickup_type).toBe('warehouse')
    expect(shadowfaxOrderBody(order, wh, gst, null).return_details.return_type).toBe('origin')
    expect(() => shadowfaxConfig({ ...env, SHADOWFAX_PICKUP_TYPE: 'hub' })).toThrow('SHADOWFAX_PICKUP_TYPE')
  })

  it('takes the AWB out of a pasted tracker link', () => {
    expect(awbFrom('http://tracker.shadowfax.in/#/awb/SF47123028257')).toBe('SF47123028257')
    expect(awbFrom('https://tracker.shadowfax.in/#/awb/sf47123028257?x=1')).toBe('SF47123028257')
    expect(awbFrom(' SF47123028257 ')).toBe('SF47123028257')
  })

  it('throws with Shadowfax’s reason when it refuses', async () => {
    const bad = fake({ '/v3/clients/orders/': { status: 400, body: { message: 'Failure', errors: 'Insufficient wallet balance to hold the order amount' } } })
    await expect(placeShadowfaxOrder(order, cfg, gst, null, bad.fetchImpl)).rejects.toThrow('Shadowfax did not book the shipment (400): Insufficient wallet balance to hold the order amount')
    expect(errorText({ message: 'Failure', errors: { pincode: ['Invalid'], contact: 'Too short' } })).toBe('pincode: Invalid; contact: Too short')
  })

  it('gets the label link', async () => {
    const ok = fake({ generate_label: { body: { message: 'Success', data: { label_url: 'https://storage.example/SF123.pdf' } } } })
    expect(await shadowfaxLabel('SF123', { cfg, fetchImpl: ok.fetchImpl })).toBe('https://storage.example/SF123.pdf')
    expect(ok.calls[0].body).toEqual({ awb_number: 'SF123', file_type: 'pdf' })
    const late = fake({ generate_label: { status: 400, body: { message: 'Label can not be requested if order is picked/cancelled' } } })
    await expect(shadowfaxLabel('SF123', { cfg, fetchImpl: late.fetchImpl })).rejects.toThrow(/picked\/cancelled/)
  })

  it('gets the label file, and refuses anything that is not a PDF', async () => {
    const answer = (file: string) => (async (u: unknown) =>
      String(u).includes('generate_label') ? Response.json({ data: { label_url: 'https://storage.example/SF123.pdf' } }) : new Response(file)) as typeof fetch
    expect(new TextDecoder().decode(await shadowfaxLabelPdf('SF123', { cfg, fetchImpl: answer('%PDF-1.4 label') }))).toBe('%PDF-1.4 label')
    await expect(shadowfaxLabelPdf('SF123', { cfg, fetchImpl: answer('<html>expired') })).rejects.toThrow(/could not be opened/)
  })

  it('books paid orders automatically; test orders only on the staging server', () => {
    const now = Date.parse('2026-12-09T09:00:00.000Z')
    const prod: ShadowfaxConfig = { ...cfg, env: 'production' }
    expect(autoBookDue(order, cfg, now)).toBe(true)
    expect(autoBookDue({ ...order, is_test: true }, cfg, now)).toBe(true)
    expect(autoBookDue({ ...order, is_test: true }, prod, now)).toBe(false)
    expect(autoBookDue({ ...order, tracking_no: 'SF1' }, cfg, now)).toBe(false)
    expect(autoBookDue({ ...order, payment_status: 'created' }, cfg, now)).toBe(false)
    expect(autoBookDue(order, cfg, now + 4 * 24 * 3600_000)).toBe(false)
    expect(autoBookDue(order, null, now)).toBe(false)
  })
})

describe('pulling the status from Shadowfax', () => {
  const single = {
    message: 'Success',
    order_details: { id: 4737896, client_order_id: 'VC-000012', awb_number: 'SF19027059672', status: 'recd_at_fwd_hub', status_display: 'Received At Forward Hub', order_date: '2026-12-10', promised_delivery_date: '2026-12-12', rider_name: null, rider_contact: null, customer_track_url: null },
    tracking_details: [
      { created: '2026-12-10T10:30:00Z', location: 'SURAT HUB', status_id: 'picked', status: 'Picked Up', remarks: 'Item picked up from seller', awb_number: 'SF19027059672' },
      { created: '2026-12-10T14:00:00Z', location: 'SURAT HUB', status_id: 'recd_at_fwd_hub', status: 'Received At Forward Hub', remarks: null, awb_number: 'SF19027059672' },
    ],
  }

  it('reads the ids, status and scan history', () => {
    expect(parseTracked(single)).toEqual({
      shadowfaxId: '4737896',
      awb: 'SF19027059672',
      clientOrderId: 'VC-000012',
      statusId: 'recd_at_fwd_hub',
      status: 'Received At Forward Hub',
      orderDate: '2026-12-10',
      promisedDelivery: '2026-12-12',
      riderName: null,
      riderContact: null,
      trackUrl: shadowfaxTrackingUrl('SF19027059672'),
      history: [
        { at: '2026-12-10T10:30:00.000Z', statusId: 'picked', status: 'Picked Up', location: 'SURAT HUB', remarks: 'Item picked up from seller' },
        { at: '2026-12-10T14:00:00.000Z', statusId: 'recd_at_fwd_hub', status: 'Received At Forward Hub', location: 'SURAT HUB', remarks: null },
      ],
    })
    // Bulk replies carry the order fields flattened.
    expect(parseTracked({ ...single.order_details, tracking_details: single.tracking_details })?.history).toHaveLength(2)
    expect(parseTracked({ message: 'Failure' })).toBeNull()
  })

  it('turns the newest scan into a courier event (nothing to record right after booking)', () => {
    expect(latestEvent(parseTracked(single)!)).toMatchObject({ awb: 'SF19027059672', status: 'IN TRANSIT', statusAt: '2026-12-10T14:00:00.000Z', channelOrderId: 'VC-000012', etd: '2026-12-12T00:00:00.000Z' })
    const fresh = parseTracked({ order_details: { ...single.order_details, status: 'new', status_display: 'New' }, tracking_details: [] })!
    expect(latestEvent(fresh)).toBeNull()
    const delivered = parseTracked({ ...single, tracking_details: [...single.tracking_details, { created: '2026-12-11T09:00:00Z', status_id: 'delivered', status: 'Delivered' }] })!
    expect(stageFor(latestEvent(delivered)!.status)).toBe('delivered')
  })
})

describe('booking by hand', () => {
  it('books New or hand-packed orders without an AWB, never shipped or unpaid ones', () => {
    const o = (fulfilment_status: string, tracking_no: string | null = null, payment_status = 'paid') => ({ fulfilment_status, tracking_no, payment_status }) as OrderRow
    expect(bookable(o('new'))).toBe(true)
    expect(bookable(o('packed'))).toBe(true)
    expect(bookable(o('packed', 'SF1'))).toBe(false)
    expect(bookable(o('shipped'))).toBe(false)
    expect(bookable(o('new', null, 'abandoned'))).toBe(false)
    expect(bookable(o('new', null, 'cod'))).toBe(true)
  })
})

describe('tracking', () => {
  it('maps courier labels onto our steps', () => {
    for (const s of ['AWB ASSIGNED', 'PICKUP SCHEDULED', 'MANIFEST GENERATED', 'OUT FOR PICKUP', 'PICKUP RESCHEDULED']) expect(stageFor(s)).toBe('packed')
    for (const s of ['PICKED UP', 'SHIPPED', 'IN TRANSIT', 'OUT FOR DELIVERY', 'REACHED AT DESTINATION HUB']) expect(stageFor(s)).toBe('shipped')
    expect(stageFor('DELIVERED')).toBe('delivered')
    for (const s of ['RTO INITIATED', 'RTO DELIVERED', 'CANCELED', 'LOST', 'UNDELIVERED - NOT CONTACTABLE', 'PICKUP EXCEPTION - QC FAILED']) expect(stageFor(s)).toBe('problem')
    expect(stageFor('NEW')).toBeNull()
  })

  it('maps Shadowfax statuses onto our order steps', () => {
    const stage = (code: string, display: string | null = null) => {
      const s = shadowfaxStatus(code, display)
      return s ? stageFor(s) : 'ignored'
    }
    expect(stage('new')).toBe('ignored')
    expect(stage('assigned_for_pickup')).toBe('packed')
    expect(stage('picked')).toBe('shipped')
    expect(stage('recd_at_fwd_hub')).toBe('shipped')
    expect(stage('ofd')).toBe('shipped')
    expect(stage('delivered')).toBe('delivered')
    for (const code of ['nc', 'cid', 'rto', 'rto_d', 'lost', 'cancelled_by_customer', 'seller_not_contactable']) expect(stage(code, 'X')).toBe('problem')
    expect(shadowfaxStatus('nc', 'Not Contactable')).toBe('UNDELIVERED - NOT CONTACTABLE')
  })

  it('parses the callback', () => {
    const ev = parseShadowfaxEvent({
      awb_number: 'SF123',
      order_id: 'VC-000042',
      event_timestamp: '2026-06-09T18:45:00+05:30',
      event: 'recd_at_fwd_hub',
      status: 'Received At Forward Hub',
      type: 'FWD',
    })
    expect(ev).toEqual({
      awb: 'SF123',
      courierName: 'Shadowfax',
      status: 'IN TRANSIT',
      statusAt: '2026-06-09T13:15:00.000Z',
      etd: null,
      channelOrderId: 'VC-000042',
      trackingUrl: shadowfaxTrackingUrl('SF123'),
    })
    expect(parseShadowfaxEvent({ awb_number: 'SF123', event: 'new' })).toBeNull()
    expect(parseShadowfaxEvent({})).toBeNull()
  })
})

describe('webhook', () => {
  const req = (body: unknown, auth?: string) =>
    new Request('http://localhost/api/courier/shadowfax', { method: 'POST', headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) }, body: JSON.stringify(body) })
  afterEach(() => {
    delete process.env.SHADOWFAX_WEBHOOK_TOKEN
  })

  it('is off until the token is set', async () => {
    expect((await shadowfaxWebhook(req({}, 'x'))).status).toBe(404)
  })

  it('rejects a missing or wrong Authorization header', async () => {
    process.env.SHADOWFAX_WEBHOOK_TOKEN = 'right-token'
    expect((await shadowfaxWebhook(req({ event: 'delivered' }))).status).toBe(401)
    expect((await shadowfaxWebhook(req({ event: 'delivered' }, 'wrong'))).status).toBe(401)
  })

  it('accepts the token with or without a prefix and ignores events with nothing to record', async () => {
    process.env.SHADOWFAX_WEBHOOK_TOKEN = 'right-token'
    for (const auth of ['right-token', 'Token right-token', 'Bearer right-token']) {
      const res = await shadowfaxWebhook(req({ awb_number: 'SF1', event: 'new' }, auth))
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ ok: true, ignored: 'no status' })
    }
  })
})
