import { describe, expect, it } from 'vitest'
import { checkoutSchema, fieldErrors, isValidGstin, normalizeMobile } from '../../src/shared/checkout'
import { computeTotals, FREE_DELIVERY, shippingLabel } from '../../src/shared/pricing'
import { normalizeState, STATES, stateCode } from '../../src/shared/states'

const valid = {
  email: '  Aarav@Example.com ',
  mobile: '98765 43210',
  name: 'Aarav Shah',
  line1: 'B-204, Sample Residency',
  line2: 'Vesu',
  landmark: '',
  pincode: '395007',
  city: 'Surat',
  state: 'Gujarat',
  wantsGst: false,
  gstin: '',
  businessName: '',
  qty: 1,
}

describe('checkout schema', () => {
  it('accepts a valid order and normalises email + mobile', () => {
    const r = checkoutSchema.parse(valid)
    expect(r.email).toBe('aarav@example.com')
    expect(r.mobile).toBe('9876543210')
  })

  it.each([
    ['9876543210', true],
    ['+91 98765 43210', true],
    ['09876543210', true],
    ['6000000000', true],
    ['5876543210', false], // must start 6–9
    ['987654321', false], // 9 digits
    ['98765432101', false], // 11 digits
  ])('mobile %s → %s', (mobile, ok) => {
    expect(checkoutSchema.safeParse({ ...valid, mobile }).success).toBe(ok)
  })

  it.each([
    ['395007', true],
    ['110001', true],
    ['012345', false], // can't start with 0
    ['39500', false],
    ['3950071', false],
  ])('pincode %s → %s', (pincode, ok) => {
    expect(checkoutSchema.safeParse({ ...valid, pincode }).success).toBe(ok)
  })

  it('requires one of the 36 states/UTs', () => {
    expect(STATES).toHaveLength(36)
    const r = checkoutSchema.safeParse({ ...valid, state: 'Atlantis' })
    expect(r.success).toBe(false)
    if (!r.success) expect(fieldErrors(r.error).state).toBe('Please select your state.')
  })

  it('only requires GSTIN + business name when the GST box is ticked', () => {
    expect(checkoutSchema.safeParse({ ...valid, wantsGst: false, gstin: 'nonsense' }).success).toBe(true)
    const r = checkoutSchema.safeParse({ ...valid, wantsGst: true, gstin: '27AAPFU0939F1ZX', businessName: '' })
    expect(r.success).toBe(false)
    if (!r.success) {
      const e = fieldErrors(r.error)
      expect(e.gstin).toBeDefined()
      expect(e.businessName).toBeDefined()
    }
    expect(checkoutSchema.safeParse({ ...valid, wantsGst: true, gstin: '27aapfu0939f1zv', businessName: 'Sample Traders' }).success).toBe(true)
  })

  it('rejects quantities outside 1–10', () => {
    expect(checkoutSchema.safeParse({ ...valid, qty: 0 }).success).toBe(false)
    expect(checkoutSchema.safeParse({ ...valid, qty: 11 }).success).toBe(false)
  })

  it('reports friendly field messages', () => {
    const r = checkoutSchema.safeParse({ ...valid, email: 'nope', name: '' })
    expect(r.success).toBe(false)
    if (!r.success) {
      const e = fieldErrors(r.error)
      expect(e.email).toBe('Enter a valid email address.')
      expect(e.name).toBe('Please enter your full name.')
    }
  })
})

describe('GSTIN', () => {
  it('validates format, state code and the mod-36 check digit', () => {
    expect(isValidGstin('27AAPFU0939F1ZV')).toBe(true) // published example GSTIN
    expect(isValidGstin('27AAPFU0939F1ZX')).toBe(false) // wrong check digit
    expect(isValidGstin('99AAPFU0939F1ZV')).toBe(false) // no such state code
    expect(isValidGstin('27AAPFU0939F1Z')).toBe(false) // 14 chars
    expect(isValidGstin(' 27aapfu0939f1zv ')).toBe(true) // trimmed + upper-cased
  })
})

describe('mobile + states helpers', () => {
  it('normalises Indian mobile formats', () => {
    expect(normalizeMobile('+91-98765-43210')).toBe('9876543210')
    expect(normalizeMobile('919876543210')).toBe('9876543210')
    expect(normalizeMobile('09876543210')).toBe('9876543210')
  })
  it('maps postal spellings to our state list', () => {
    expect(normalizeState('GUJARAT')).toBe('Gujarat')
    expect(normalizeState('Dadra & Nagar Haveli')).toBe('Dadra and Nagar Haveli and Daman and Diu')
    expect(normalizeState('Orissa')).toBe('Odisha')
    expect(stateCode('Gujarat')).toBe('24')
  })
})

describe('pricing', () => {
  it('computes totals in paise; delivery is free', () => {
    expect(shippingLabel(FREE_DELIVERY)).toBe('Free')
    expect(computeTotals(3, FREE_DELIVERY)).toEqual({
      qty: 3,
      mrpPaise: 839700,
      subtotalPaise: 671760,
      discountPaise: 167940,
      couponDiscountPaise: 0,
      shippingPaise: 0,
      codFeePaise: 0,
      totalPaise: 671760,
    })
  })
  it('cash on delivery adds a flat ₹100 per order; coupons never discount it', () => {
    const t = computeTotals(2, { status: 'set', paise: 13600 }, 20000, 'cod')
    expect(t.codFeePaise).toBe(10000)
    expect(t.totalPaise).toBe(447840 - 20000 + 13600 + 10000)
    expect(computeTotals(1, { status: 'set', paise: 0 }, 0, 'cod').codFeePaise).toBe(10000)
    expect(computeTotals(5, { status: 'set', paise: 0 }, 0, 'cod').codFeePaise).toBe(10000)
    expect(computeTotals(2, { status: 'set', paise: 13600 }, 20000, 'online').codFeePaise).toBe(0)
  })
  it('accepts the payment method, defaulting to online', () => {
    const base = { email: 'a@b.co', mobile: '9876543210', name: 'Asha', line1: 'B-204 Tower', line2: 'Vesu Road', pincode: '395007', city: 'Surat', state: 'Gujarat', qty: 1 }
    expect(checkoutSchema.parse(base).paymentMethod).toBe('online')
    expect(checkoutSchema.parse({ ...base, paymentMethod: 'cod' }).paymentMethod).toBe('cod')
    expect(checkoutSchema.safeParse({ ...base, paymentMethod: 'cheque' }).success).toBe(false)
  })
  it('prepaid pays no delivery; COD pays only the flat ₹100', () => {
    expect(computeTotals(2, FREE_DELIVERY, 0, 'online').totalPaise).toBe(447840)
    expect(computeTotals(2, FREE_DELIVERY, 0, 'cod').totalPaise).toBe(447840 + 10000)
    // Orders placed before free delivery still total correctly.
    expect(computeTotals(1, { status: 'set', paise: 4900 }).totalPaise).toBe(223920 + 4900)
    expect(shippingLabel({ status: 'set', paise: 4900 })).toBe('₹49.00')
  })
})
