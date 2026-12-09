import { beforeEach, describe, expect, it } from 'vitest'
import { resetShiprocketCache, type ShiprocketConfig } from '../../server/shiprocket'
import { assignAwb, autoShipDue, schedulePickup, shippingLabel } from '../../server/shiprocket-ship'

const cfg: ShiprocketConfig = { email: 'api@example.com', password: 'pw', pickupPincode: '395007', boxKg: 1.4, box: { l: 26, b: 20, h: 12 }, pick: 'recommended', pickupLocation: 'warehouse', sendOrders: 'live', autoShip: true }

/** A fake Shiprocket: logs in, then answers each call with the next reply. */
function fake(...replies: [number, unknown][]) {
  resetShiprocketCache() // each fake logs in afresh
  const calls: { url: string; body: unknown }[] = []
  const queue = [[200, { token: 'tok' }] as [number, unknown], ...replies]
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : null })
    const [status, body] = queue.shift()!
    return new Response(JSON.stringify(body), { status })
  }) as typeof fetch
  return { fetchImpl, calls }
}

beforeEach(() => resetShiprocketCache())

describe('which orders get their courier booked automatically', () => {
  const o = { payment_status: 'paid', shiprocket_shipment_id: 555, fulfilment_status: 'new', is_test: false } as const
  it('a paid order in Shiprocket, not yet packed, when SHIPROCKET_AUTO_SHIP is on', () => {
    expect(autoShipDue(o, cfg)).toBe(true)
    expect(autoShipDue({ ...o, payment_status: 'cod' }, cfg)).toBe(true)
    expect(autoShipDue(o, { ...cfg, autoShip: false })).toBe(false)
    expect(autoShipDue(o, null)).toBe(false)
  })
  it('not before it is in Shiprocket, once packed, or unpaid', () => {
    expect(autoShipDue({ ...o, shiprocket_shipment_id: null }, cfg)).toBe(false)
    expect(autoShipDue({ ...o, fulfilment_status: 'packed' }, cfg)).toBe(false)
    expect(autoShipDue({ ...o, payment_status: 'refunded' }, cfg)).toBe(false)
  })
  it('test-mode orders only with SHIPROCKET_SEND_ORDERS=all (they cost real wallet money)', () => {
    expect(autoShipDue({ ...o, is_test: true }, cfg)).toBe(false)
    expect(autoShipDue({ ...o, is_test: true }, { ...cfg, sendOrders: 'all' })).toBe(true)
  })
})

describe('Shiprocket courier calls', () => {
  it('assigns the AWB with the chosen courier', async () => {
    const { fetchImpl, calls } = fake([200, { awb_assign_status: 1, response: { data: { awb_code: '1234567890', courier_name: 'Delhivery Surface', shipment_id: 555 } } }])
    expect(await assignAwb(555, 24, cfg, fetchImpl)).toEqual({ awb: '1234567890', courierName: 'Delhivery Surface' })
    expect(calls[1].url).toMatch(/\/courier\/assign\/awb$/)
    expect(calls[1].body).toEqual({ shipment_id: 555, courier_id: 24 })
  })

  it('leaves the courier to Shiprocket when none is given', async () => {
    const { fetchImpl, calls } = fake([200, { awb_assign_status: 1, response: { data: { awb_code: 'X1', courier_name: 'Xpressbees' } } }])
    await assignAwb(555, null, cfg, fetchImpl)
    expect(calls[1].body).toEqual({ shipment_id: 555 })
  })

  it('throws with Shiprocket’s reason, also when it answers 200 without an AWB', async () => {
    const low = fake([200, { awb_assign_status: 0, response: { data: { awb_assign_error: 'Insufficient wallet balance. Please recharge.' } } }])
    await expect(assignAwb(555, null, cfg, low.fetchImpl)).rejects.toThrow(/could not assign a courier \(200\): Insufficient wallet balance/)
    const bad = fake([400, { message: 'Courier not serviceable', status_code: 400 }])
    await expect(assignAwb(555, 24, cfg, bad.fetchImpl)).rejects.toThrow(/\(400\): Courier not serviceable/)
  })

  it('schedules the pickup and returns its date', async () => {
    const { fetchImpl, calls } = fake([200, { pickup_status: 1, response: { pickup_scheduled_date: '2026-12-10 10:00:00', pickup_token_number: 'Ref 1' } }])
    expect(await schedulePickup(555, cfg, fetchImpl)).toEqual({ date: '2026-12-10 10:00:00' })
    expect(calls[1].url).toMatch(/\/courier\/generate\/pickup$/)
    expect(calls[1].body).toEqual({ shipment_id: [555] })
  })

  it('treats "already in pickup queue" as done, other refusals as errors', async () => {
    const again = fake([400, { message: 'Already in Pickup Queue.', status_code: 400 }])
    expect(await schedulePickup(555, cfg, again.fetchImpl)).toEqual({ date: null })
    const no = fake([400, { message: 'Pickup not available for this pincode' }])
    await expect(schedulePickup(555, cfg, no.fetchImpl)).rejects.toThrow(/could not schedule the pickup \(400\): Pickup not available/)
  })

  it('gets the label PDF link', async () => {
    const { fetchImpl, calls } = fake([200, { label_created: 1, label_url: 'https://kr-shipmultichannel.s3.amazonaws.com/label.pdf', not_created: [] }])
    expect(await shippingLabel(555, { cfg, fetchImpl })).toBe('https://kr-shipmultichannel.s3.amazonaws.com/label.pdf')
    expect(calls[1].url).toMatch(/\/courier\/generate\/label$/)
    const no = fake([200, { label_created: 0, not_created: [555], message: 'AWB not assigned' }])
    await expect(shippingLabel(555, { cfg, fetchImpl: no.fetchImpl })).rejects.toThrow(/AWB not assigned/)
  })
})
