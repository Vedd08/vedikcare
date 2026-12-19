import { beforeEach, describe, expect, it, vi } from 'vitest'

type Res = { data: unknown; error: { code: string; message: string } | null }
let answers: Res[] = []
let tries = 0
vi.mock('../../server/db', () => ({
  db: () => ({
    from: (table: string) => ({
      insert: () =>
        table === 'orders' ? { select: () => ({ single: async () => (tries++, answers.length > 1 ? answers.shift() : answers[0]) }) } : Promise.resolve({ data: null, error: null }),
    }),
  }),
  must: (r: Res) => {
    if (r.error) throw new Error(r.error.message)
    return r.data
  },
}))
const { insertOrder } = await import('../../server/create-order')
const { checkoutSchema } = await import('../../src/shared/checkout')

const input = checkoutSchema.parse({
  email: 'a@example.com', mobile: '9876543210', name: 'Test Person', line1: '12 A Tower', line2: 'MG Road', pincode: '395007', city: 'Surat', state: 'Gujarat', qty: 1,
})
const dup = (key: string): Res => ({ data: null, error: { code: '23505', message: `duplicate key value violates unique constraint "${key}"` } })
const ok: Res = { data: { id: 'x', order_no: 'VC-000105' }, error: null }
const cfg = { paymentsMode: 'live', gst: { registered: false } } as never

beforeEach(() => void (tries = 0))

describe('order numbers', () => {
  it('skips numbers already in use', async () => {
    answers = [dup('orders_order_no_key'), dup('orders_order_no_key'), ok]
    expect((await insertOrder(input, cfg)).order_no).toBe('VC-000105')
    expect(tries).toBe(3)
  })
  it('does not retry other errors', async () => {
    answers = [dup('orders_public_token_key')]
    await expect(insertOrder(input, cfg)).rejects.toThrow('public_token')
    expect(tries).toBe(1)
  })
  it('gives up in the end', async () => {
    answers = [dup('orders_order_no_key')]
    await expect(insertOrder(input, cfg)).rejects.toThrow('order_no')
    expect(tries).toBe(21)
  })
})
