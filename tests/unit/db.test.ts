/**
 * Database rules, run against the LOCAL Supabase (skipped when it isn't running):
 *   npx supabase start && npm test
 */
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db, isLocalDatabase } from '../../server/db'

let up = false
try {
  up = isLocalDatabase() && (await fetch(`${process.env.SUPABASE_URL}/rest/v1/`, { headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '' } })).ok
} catch {
  up = false
}

const created: string[] = []
const SERIES = `UT${Date.now().toString(36).toUpperCase()}` // unique series per run → isolated counters

async function newOrder(total = 223920) {
  const { data, error } = await db()
    .from('orders')
    .insert({
      is_test: true, email: 'test@example.com', mobile: '9876543210', name: 'Unit Test', line1: 'L1', line2: 'L2', pincode: '395007',
      city: 'Surat', state: 'Gujarat', state_code: '24', qty: total / 223920, unit_price_paise: 223920, unit_mrp_paise: 279900,
      subtotal_paise: total, discount_paise: (279900 - 223920) * (total / 223920), total_paise: total, razorpay_order_id: `order_UT${randomUUID().slice(0, 12)}`,
    })
    .select('id, razorpay_order_id, total_paise')
    .single()
  if (error) throw error
  created.push(data.id)
  return data as { id: string; razorpay_order_id: string; total_paise: number }
}
const rpc = async <T>(fn: string, args: Record<string, unknown>) => {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw error
  return data as T
}
const paid = (o: { id: string; razorpay_order_id: string; total_paise: number }, extra: Record<string, unknown> = {}) =>
  rpc<string>('mark_order_paid', {
    p_order: o.id, p_razorpay_order_id: o.razorpay_order_id, p_payment_id: 'pay_UT1', p_amount_paise: o.total_paise, p_currency: 'INR',
    p_method: 'upi', p_source: 'test', p_invoice_series: SERIES, p_invoice_draft: true, ...extra,
  })
const status = async (id: string) => (await db().from('orders').select('payment_status, needs_review, review_reason').eq('id', id).single()).data!

describe.runIf(up)('database rules (local Supabase)', () => {
  beforeAll(() => expect(isLocalDatabase()).toBe(true))
  afterAll(async () => {
    if (!created.length) return
    await db().from('invoices').delete().in('order_id', created)
    await db().from('orders').delete().in('id', created)
    await db().from('invoice_counters').delete().eq('series', SERIES)
  })

  it('failed → paid is allowed (late capture), and allocates an invoice', async () => {
    const o = await newOrder()
    expect(await rpc('mark_order_failed', { p_order: o.id, p_payment_id: 'pay_UT0', p_code: 'TIMEOUT', p_source: 'test' })).toBe('failed')
    expect(await paid(o)).toBe('paid')
    expect((await status(o.id)).payment_status).toBe('paid')
    const inv = (await db().from('invoices').select('invoice_no').eq('order_id', o.id).single()).data!
    expect(inv.invoice_no).toMatch(new RegExp(`^${SERIES}/\\d{2}-\\d{2}/\\d{4}$`))
  })

  it('paid → a later payment.failed never downgrades it', async () => {
    const o = await newOrder()
    expect(await paid(o)).toBe('paid')
    expect(await rpc('mark_order_failed', { p_order: o.id, p_payment_id: 'pay_UT2', p_code: 'BAD_REQUEST_ERROR', p_source: 'test' })).toBe('ignored_paid')
    expect((await status(o.id)).payment_status).toBe('paid')
  })

  it('abandoned → paid is allowed', async () => {
    const o = await newOrder()
    await db().from('orders').update({ created_at: new Date(Date.now() - 60 * 60_000).toISOString() }).eq('id', o.id)
    expect(await rpc<number>('abandon_stale_orders', { p_minutes: 30 })).toBeGreaterThanOrEqual(1)
    expect((await status(o.id)).payment_status).toBe('abandoned')
    expect(await paid(o)).toBe('paid')
  })

  it('mark paid is idempotent (verify + webhook both arrive)', async () => {
    const o = await newOrder()
    const [a, b] = await Promise.all([paid(o, { p_source: 'verify' }), paid(o, { p_source: 'webhook' })])
    expect([a, b].sort()).toEqual(['already_paid', 'paid'])
    const invs = (await db().from('invoices').select('id').eq('order_id', o.id)).data!
    expect(invs).toHaveLength(1)
  })

  it.each([
    ['amount', { p_amount_paise: 100 }, 'amount_mismatch'],
    ['currency', { p_currency: 'USD' }, 'currency_mismatch'],
    ['razorpay order', { p_razorpay_order_id: 'order_SOMEONEELSE' }, 'razorpay_order_mismatch'],
  ])('%s mismatch → flagged for review, not paid', async (_, extra, reason) => {
    const o = await newOrder()
    expect(await paid(o, extra)).toBe('mismatch')
    const s = await status(o.id)
    expect(s).toMatchObject({ payment_status: 'created', needs_review: true, review_reason: reason })
  })

  it('invoice numbers stay gap-free and unique under 50 concurrent allocations', async () => {
    const orders = await Promise.all(Array.from({ length: 50 }, () => newOrder()))
    const results = await Promise.all(orders.map((o) => paid(o)))
    expect(results.every((r) => r === 'paid')).toBe(true)
    const { data } = await db().from('invoices').select('seq, invoice_no').eq('series', SERIES).order('seq')
    const mine = data!.filter((r) => orders.length && r.invoice_no.startsWith(SERIES))
    const seqs = mine.map((r) => r.seq)
    expect(new Set(seqs).size).toBe(seqs.length) // no duplicates
    expect(seqs).toEqual(Array.from({ length: seqs.length }, (_, i) => i + 1)) // no gaps
  }, 60000)

  it('refund on an invoiced order → refunded + credit note required', async () => {
    const o = await newOrder()
    await paid(o)
    await rpc('record_refund', { p_order: o.id, p_refund_id: `rfnd_UT${randomUUID().slice(0, 8)}`, p_payment_id: 'pay_UT1', p_amount_paise: o.total_paise, p_status: 'processed', p_source: 'test' })
    const r = (await db().from('orders').select('payment_status, credit_note_required, refunded_paise').eq('id', o.id).single()).data!
    expect(r).toEqual({ payment_status: 'refunded', credit_note_required: true, refunded_paise: o.total_paise })
    // A late payment.captured replay must not "re-pay" a refunded order.
    expect(await paid(o)).toBe('already_paid')
  })

  it('fulfilment: New → Packed → Shipped (needs tracking) → Delivered, nothing else', async () => {
    const o = await newOrder()
    const adv = (to: string, courier?: string, tracking?: string) => rpc<string>('advance_fulfilment', { p_order: o.id, p_to: to, p_courier: courier ?? null, p_tracking: tracking ?? null, p_actor: 'test' })
    expect(await adv('packed')).toBe('not_paid')
    await paid(o)
    expect(await adv('shipped', 'X', '1')).toBe('invalid_transition')
    expect(await adv('packed')).toBe('ok')
    expect(await adv('shipped')).toBe('tracking_required')
    expect(await adv('shipped', 'Delhivery', 'AWB123')).toBe('ok')
    expect(await adv('delivered')).toBe('ok')
    expect(await adv('delivered')).toBe('invalid_transition')
  })

  it('courier updates move the order forward only, fill skipped steps, and ignore late older events', async () => {
    const o = await newOrder()
    const upd = (to: string | null, status: string, at: string, awb: string | null = 'AWB9') =>
      rpc<string>('courier_update', {
        p_order: o.id, p_to: to, p_courier: 'Delhivery Surface', p_tracking: awb, p_tracking_url: awb ? `https://tracker.shadowfax.in/#/awb/${awb}` : null,
        p_status: status, p_status_at: at, p_etd: '2026-12-12T10:00:00Z',
      })
    expect(await upd('shipped', 'IN TRANSIT', '2026-12-09T10:00:00Z')).toBe('not_paid')
    await paid(o)
    // A missed "packed" webhook: New → Shipped fills packed_at too.
    expect(await upd('shipped', 'IN TRANSIT', '2026-12-09T10:00:00Z')).toBe('advanced')
    const row = (await db().from('orders').select('fulfilment_status, packed_at, shipped_at, courier, tracking_no, tracking_url, courier_status').eq('id', o.id).single()).data!
    expect(row).toMatchObject({ fulfilment_status: 'shipped', courier: 'Delhivery Surface', tracking_no: 'AWB9', tracking_url: 'https://tracker.shadowfax.in/#/awb/AWB9', courier_status: 'IN TRANSIT' })
    expect(row.packed_at).not.toBeNull()
    expect(row.shipped_at).not.toBeNull()
    // A late, older "packed" event changes nothing.
    expect(await upd('packed', 'PICKUP SCHEDULED', '2026-12-08T10:00:00Z')).toBe('stale')
    // Same stage, newer status: recorded, not advanced.
    expect(await upd('shipped', 'OUT FOR DELIVERY', '2026-12-10T08:00:00Z', null)).toBe('updated')
    expect(await upd('delivered', 'DELIVERED', '2026-12-10T12:00:00Z')).toBe('advanced')
    const done = (await db().from('orders').select('fulfilment_status, delivered_at, tracking_no, courier_status').eq('id', o.id).single()).data!
    expect(done).toMatchObject({ fulfilment_status: 'delivered', tracking_no: 'AWB9', courier_status: 'DELIVERED' })
    expect(done.delivered_at).not.toBeNull()
  })

  it('webhook events: skipped only once processed; a failed attempt is re-run', async () => {
    const id = `evt_UT${randomUUID()}`
    expect(await rpc('begin_webhook_event', { p_event_id: id, p_type: 'payment.captured', p_order_ref: null, p_payment_ref: null })).toBe(true)
    await rpc('finish_webhook_event', { p_event_id: id, p_error: 'boom' }) // processing failed
    expect(await rpc('begin_webhook_event', { p_event_id: id, p_type: 'payment.captured', p_order_ref: null, p_payment_ref: null })).toBe(true) // retry runs
    await rpc('finish_webhook_event', { p_event_id: id, p_error: null })
    expect(await rpc('begin_webhook_event', { p_event_id: id, p_type: 'payment.captured', p_order_ref: null, p_payment_ref: null })).toBe(false) // duplicate skipped
    await db().from('webhook_events').delete().eq('event_id', id)
  })

  it('rate limit allows N per window, then blocks', async () => {
    const key = `ut:${randomUUID()}`
    const hits = []
    for (let i = 0; i < 7; i++) hits.push(await rpc<boolean>('hit_rate_limit', { p_key: key, p_limit: 5, p_window_seconds: 600 }))
    expect(hits).toEqual([true, true, true, true, true, false, false])
    await db().from('rate_limits').delete().eq('key', key)
  })

  it('the public API key cannot read or call anything', async () => {
    const anon = process.env.SUPABASE_ANON_KEY!
    const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/orders?select=id&limit=1`, { headers: { apikey: anon, authorization: `Bearer ${anon}` } })
    expect([401, 403, 404].includes(r.status) || (r.ok && ((await r.json()) as unknown[]).length === 0)).toBe(true)
    const f = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/mark_order_paid`, { method: 'POST', headers: { apikey: anon, authorization: `Bearer ${anon}`, 'content-type': 'application/json' }, body: '{}' })
    expect(f.ok).toBe(false)
  })
})
