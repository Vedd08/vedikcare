import { afterEach, describe, expect, it } from 'vitest'
import { loadConfig } from '../../server/config'
import { deliversTo } from '../../src/shared/checkout'

const KEYS = ['PAYMENTS_MODE', 'GST_REGISTERED', 'SELLER_GSTIN', 'HSN_CODE', 'GST_RATE', 'INVOICE_PREFIX', 'RAZORPAY_KEY_ID'] as const
const set = (vars: Partial<Record<(typeof KEYS)[number], string>>) => Object.assign(process.env, vars)

describe('live payments and GST', () => {
  afterEach(() => {
    for (const k of KEYS) delete process.env[k]
  })

  it('a registered seller cannot go live without the GST details', () => {
    set({ PAYMENTS_MODE: 'live', RAZORPAY_KEY_ID: 'rzp_live_x' })
    expect(() => loadConfig()).toThrow(/SELLER_GSTIN/)
  })

  it('without a GSTIN (GST_REGISTERED=false) it goes live with final, non-draft invoices in the VC series', () => {
    set({ PAYMENTS_MODE: 'live', GST_REGISTERED: 'false', RAZORPAY_KEY_ID: 'rzp_live_x', GST_RATE: '18', SELLER_GSTIN: 'ignored' })
    const cfg = loadConfig()
    expect(cfg.gst).toMatchObject({ registered: false, sellerGstin: null, rateBp: null, complete: false })
    expect(cfg.invoiceSeries).toBe('VC')
    expect(cfg.invoiceDraft).toBe(false)
  })

  it('still refuses a test Razorpay key or a TEST invoice prefix in live mode', () => {
    set({ PAYMENTS_MODE: 'live', GST_REGISTERED: 'false', RAZORPAY_KEY_ID: 'rzp_test_x' })
    expect(() => loadConfig()).toThrow(/test key/)
    set({ RAZORPAY_KEY_ID: 'rzp_live_x', INVOICE_PREFIX: 'TEST1' })
    expect(() => loadConfig()).toThrow(/TEST/)
  })

  it('test mode stays draft either way', () => {
    set({ GST_REGISTERED: 'false' })
    expect(loadConfig()).toMatchObject({ paymentsMode: 'test', invoiceSeries: 'TEST', invoiceDraft: true })
  })
})

describe('Gujarat-only delivery (no GSTIN)', () => {
  it('delivers anywhere for a registered seller', () => {
    expect(deliversTo(false, '560034', 'Karnataka')).toBe(true)
  })

  it('delivers only to Gujarat pincodes and the Gujarat state otherwise', () => {
    expect(deliversTo(true, '395007', 'Gujarat')).toBe(true)
    expect(deliversTo(true, '380001')).toBe(true)
    expect(deliversTo(true, '560034')).toBe(false)
    expect(deliversTo(true, '400053', 'Gujarat')).toBe(false)
    // A 396 pincode in Daman: the state decides.
    expect(deliversTo(true, '396210', 'Dadra and Nagar Haveli and Daman and Diu')).toBe(false)
  })
})

describe('cash on delivery switch', () => {
  const saved = process.env.COD_ENABLED
  afterEach(() => {
    if (saved === undefined) delete process.env.COD_ENABLED
    else process.env.COD_ENABLED = saved
  })

  it('is on unless COD_ENABLED=false', () => {
    delete process.env.COD_ENABLED
    expect(loadConfig().codEnabled).toBe(true)
    process.env.COD_ENABLED = 'true'
    expect(loadConfig().codEnabled).toBe(true)
    process.env.COD_ENABLED = 'FALSE'
    expect(loadConfig().codEnabled).toBe(false)
  })
})
