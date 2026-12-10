import { beforeEach, describe, expect, it } from 'vitest'
import { etdToIso, pickCourier, quoteShipping, resetShiprocketCache, shiprocketConfig, type ShiprocketConfig } from '../../server/shiprocket'

const cfg: ShiprocketConfig = { email: 'api@example.com', password: 'pw', pickupPincode: '395007', boxKg: 1.3, box: { l: 26, b: 20, h: 12 }, pick: 'recommended', pickupLocation: 'Primary', sendOrders: 'live', autoShip: false }

/** Shaped like the "Successful Call" example in Shiprocket's API docs (trimmed). */
const reply = {
  status: 200,
  data: {
    available_courier_companies: [
      { courier_company_id: 43, courier_name: 'Delhivery Surface', rate: 79.5, estimated_delivery_days: '4', etd: 'Dec 12, 2026' },
      { courier_company_id: 10, courier_name: 'Cheap Courier', rate: 61, estimated_delivery_days: '6', etd: 'Dec 14, 2026' },
    ],
    recommended_courier_company_id: 43,
    shiprocket_recommended_courier_id: 43,
  },
}

type Call = { url: string; init?: RequestInit }
function fakeFetch(responses: (() => Response)[]) {
  const calls: Call[] = []
  const impl = (async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), init })
    const next = responses.shift()
    if (!next) throw new Error('unexpected fetch')
    return next()
  }) as typeof fetch
  return { impl, calls }
}
const jsonRes = (body: unknown, status = 200) => () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const loginOk = jsonRes({ token: 'tok-1' })

beforeEach(() => resetShiprocketCache())

describe('shiprocket config', () => {
  it('is off until email, password and pickup pincode are all set', () => {
    expect(shiprocketConfig({ SHIPROCKET_EMAIL: 'a@b.c', SHIPROCKET_PASSWORD: 'x' })).toBeNull()
    const c = shiprocketConfig({ SHIPROCKET_EMAIL: 'a@b.c', SHIPROCKET_PASSWORD: 'x', SHIPROCKET_PICKUP_PINCODE: '395007', SHIPROCKET_BOX_CM: '30x22x10', SHIPROCKET_BOX_KG: '1.25' })
    expect(c).toMatchObject({ pickupPincode: '395007', boxKg: 1.25, box: { l: 30, b: 22, h: 10 }, pick: 'recommended' })
  })

  it('rejects a bad pickup pincode', () => {
    expect(() => shiprocketConfig({ SHIPROCKET_EMAIL: 'a', SHIPROCKET_PASSWORD: 'b', SHIPROCKET_PICKUP_PINCODE: '3950' })).toThrow()
  })
})

describe('courier choice', () => {
  it('charges the recommended courier, rounded up to whole rupees', () => {
    expect(pickCourier(reply, 'recommended')).toEqual({ paise: 8000, courierId: 43, courierName: 'Delhivery Surface', etdDays: 4, etdDate: '2026-12-12', cod: true })
  })

  it('can charge the cheapest instead, and falls back to it when the recommendation is missing', () => {
    expect(pickCourier(reply, 'cheapest')?.courierId).toBe(10)
    const noRec = { data: { ...reply.data, recommended_courier_company_id: 999, shiprocket_recommended_courier_id: 999 } }
    expect(pickCourier(noRec, 'recommended')?.courierId).toBe(10)
  })

  it('uses the preferred courier wherever it serves the pincode, else the usual choice', () => {
    const withSfx = {
      data: {
        ...reply.data,
        available_courier_companies: [
          ...reply.data.available_courier_companies,
          { courier_company_id: 201, courier_name: 'Shadowfax Surface', rate: 95, cod: 1 },
          { courier_company_id: 202, courier_name: 'Shadowfax Air', rate: 140, cod: 1 },
        ],
      },
    }
    expect(pickCourier(withSfx, 'recommended', 'shadowfax')).toMatchObject({ courierId: 201, courierName: 'Shadowfax Surface', paise: 9500 })
    expect(pickCourier(reply, 'recommended', 'shadowfax')?.courierId).toBe(43)
    expect(shiprocketConfig({ SHIPROCKET_EMAIL: 'a', SHIPROCKET_PASSWORD: 'b', SHIPROCKET_PICKUP_PINCODE: '395007', SHIPROCKET_PREFER_COURIER: ' Shadowfax ' })?.prefer).toBe('shadowfax')
  })

  it('reports cash on delivery as unavailable only when no courier collects cash', () => {
    const noCod = { data: { ...reply.data, available_courier_companies: reply.data.available_courier_companies.map((c) => ({ ...c, cod: 0 })) } }
    expect(pickCourier(noCod, 'recommended')?.cod).toBe(false)
    const oneCod = { data: { ...reply.data, available_courier_companies: [{ ...reply.data.available_courier_companies[0], cod: 0 }, { ...reply.data.available_courier_companies[1], cod: 1 }] } }
    expect(pickCourier(oneCod, 'recommended')?.cod).toBe(true)
  })

  it('returns null when no courier serves the pincode', () => {
    expect(pickCourier({ data: { available_courier_companies: [] } }, 'recommended')).toBeNull()
    expect(pickCourier({ status: 404, message: 'No courier' }, 'recommended')).toBeNull()
  })

  it('parses the etd date', () => {
    expect(etdToIso('Jul 01, 2024')).toBe('2024-07-01')
    expect(etdToIso('soon')).toBeNull()
  })
})

describe('quoteShipping', () => {
  it('logs in, asks for the rate with the box details, and caches the answer', async () => {
    const f = fakeFetch([loginOk, jsonRes(reply)])
    const r = await quoteShipping('110030', 2, { cfg, fetchImpl: f.impl, now: () => 1000 })
    expect(r).toEqual({ status: 'ok', quote: expect.objectContaining({ paise: 8000, etdDays: 4 }) })
    expect(f.calls[0].url).toMatch(/\/auth\/login$/)
    const q = new URL(f.calls[1].url).searchParams
    expect(Object.fromEntries(q)).toMatchObject({ pickup_postcode: '395007', delivery_postcode: '110030', cod: '0', weight: '2.6', height: '24', declared_value: '4478' })
    expect((f.calls[1].init!.headers as Record<string, string>).authorization).toBe('Bearer tok-1')

    // Same pincode + qty within 30 minutes: no new calls.
    expect(await quoteShipping('110030', 2, { cfg, fetchImpl: f.impl, now: () => 1000 + 60_000 })).toEqual(r)
    expect(f.calls).toHaveLength(2)
  })

  it('logs in again once when the token is rejected', async () => {
    const f = fakeFetch([loginOk, jsonRes({ message: 'Token expired' }, 401), jsonRes({ token: 'tok-2' }), jsonRes(reply)])
    const r = await quoteShipping('110030', 1, { cfg, fetchImpl: f.impl })
    expect(r.status).toBe('ok')
    expect((f.calls[3].init!.headers as Record<string, string>).authorization).toBe('Bearer tok-2')
  })

  it('reports not_serviceable for an empty courier list or a 404', async () => {
    expect((await quoteShipping('790001', 1, { cfg, fetchImpl: fakeFetch([loginOk, jsonRes({ data: { available_courier_companies: [] } })]).impl })).status).toBe(
      'not_serviceable',
    )
    resetShiprocketCache()
    expect((await quoteShipping('790002', 1, { cfg, fetchImpl: fakeFetch([loginOk, jsonRes({ status: 404, message: 'No courier' }, 404)]).impl })).status).toBe(
      'not_serviceable',
    )
  })

  it('reports unavailable (and does not cache it) on bad login, server errors or network failure', async () => {
    expect((await quoteShipping('110030', 1, { cfg, fetchImpl: fakeFetch([jsonRes({ message: 'Invalid credentials' }, 403)]).impl })).status).toBe('unavailable')
    expect((await quoteShipping('110030', 1, { cfg, fetchImpl: fakeFetch([loginOk, jsonRes({ message: 'oops' }, 500)]).impl })).status).toBe('unavailable')
    const down = (async () => {
      throw new TypeError('fetch failed')
    }) as unknown as typeof fetch
    expect((await quoteShipping('110030', 1, { cfg, fetchImpl: down })).status).toBe('unavailable')
    // Not cached: the next try reaches Shiprocket again (the token from the second case is reused).
    expect((await quoteShipping('110030', 1, { cfg, fetchImpl: fakeFetch([jsonRes(reply)]).impl })).status).toBe('ok')
  })

  it('treats a reply without a courier list as unavailable, not as "can’t deliver"', async () => {
    expect((await quoteShipping('110030', 1, { cfg, fetchImpl: fakeFetch([loginOk, jsonRes({ status: 200 })]).impl })).status).toBe('unavailable')
  })

  it('never calls Shiprocket for a bad pincode or quantity', async () => {
    const f = fakeFetch([])
    expect((await quoteShipping('12345', 1, { cfg, fetchImpl: f.impl })).status).toBe('not_serviceable')
    expect((await quoteShipping('110030', 0, { cfg, fetchImpl: f.impl })).status).toBe('not_serviceable')
    expect(f.calls).toHaveLength(0)
  })
})
