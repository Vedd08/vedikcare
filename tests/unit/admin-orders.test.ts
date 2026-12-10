import { afterEach, describe, expect, it } from 'vitest'
import { realOnly } from '../../server/admin-orders'

/** Records the filters applied, like the supabase-js query builder (each call returns the builder). */
const fakeQuery = () => {
  const calls: unknown[][] = []
  const q = { calls, eq: (...args: unknown[]) => (calls.push(['eq', ...args]), q) }
  return q
}

describe('test orders in the admin', () => {
  afterEach(() => {
    delete process.env.PAYMENTS_MODE
  })

  it('are shown while payments are in test mode', () => {
    expect(realOnly(fakeQuery()).calls).toEqual([])
    process.env.PAYMENTS_MODE = 'test'
    expect(realOnly(fakeQuery()).calls).toEqual([])
  })

  it('are left out once payments are live', () => {
    process.env.PAYMENTS_MODE = 'live'
    expect(realOnly(fakeQuery()).calls).toEqual([['eq', 'is_test', false]])
    process.env.PAYMENTS_MODE = ' LIVE '
    expect(realOnly(fakeQuery()).calls).toEqual([['eq', 'is_test', false]])
  })
})
