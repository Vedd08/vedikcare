import { describe, expect, it } from 'vitest'
import { lookupPincode } from '../../server/pincode'

const reply = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

describe('pincode lookup', () => {
  it('returns city + state from a delivery post office', async () => {
    const fetchImpl = reply([
      {
        Status: 'Success',
        PostOffice: [
          { District: 'Surat', State: 'Gujarat', DeliveryStatus: 'Non-Delivery' },
          { District: 'Surat', State: 'Gujarat', DeliveryStatus: 'Delivery' },
        ],
      },
    ])
    expect(await lookupPincode('395007', { fetchImpl })).toEqual({ status: 'found', city: 'Surat', state: 'Gujarat', deliverable: true })
  })

  it('normalises state spellings and flags non-delivery areas', async () => {
    const fetchImpl = reply([{ Status: 'Success', PostOffice: [{ District: 'Puducherry', State: 'Pondicherry', DeliveryStatus: 'Non-Delivery' }] }])
    expect(await lookupPincode('605001', { fetchImpl })).toEqual({ status: 'found', city: 'Puducherry', state: 'Puducherry', deliverable: false })
  })

  it('reports not_found for unknown pincodes', async () => {
    const fetchImpl = reply([{ Status: 'Error', PostOffice: null }])
    expect(await lookupPincode('999999', { fetchImpl })).toEqual({ status: 'not_found' })
  })

  it('reports unavailable on HTTP errors, bad JSON and timeouts', async () => {
    expect(await lookupPincode('395007', { fetchImpl: reply({}, 502) })).toEqual({ status: 'unavailable' })
    const badJson = (async () => new Response('<html>')) as unknown as typeof fetch
    expect(await lookupPincode('395007', { fetchImpl: badJson })).toEqual({ status: 'unavailable' })
    const slow = ((_: string, init: RequestInit) =>
      new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('timeout', 'TimeoutError'))))) as unknown as typeof fetch
    const t0 = Date.now()
    expect(await lookupPincode('395007', { fetchImpl: slow, timeoutMs: 150 })).toEqual({ status: 'unavailable' })
    expect(Date.now() - t0).toBeLessThan(1000)
  })

  it('never calls out for malformed pincodes', async () => {
    let called = false
    const fetchImpl = (async () => {
      called = true
      return new Response('[]')
    }) as unknown as typeof fetch
    expect(await lookupPincode('12', { fetchImpl })).toEqual({ status: 'not_found' })
    expect(called).toBe(false)
  })
})
