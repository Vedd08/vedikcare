/**
 * DEV ONLY — fills the LOCAL database with realistic fake orders in every status, using the
 * real code paths (insertOrder → mark_order_paid → post-payment PDF + emails → fulfilment).
 *
 *   npm run seed:orders            wipe test orders, then seed
 *   npm run seed:orders -- --keep  add to existing orders
 *
 * Refuses to run when PAYMENTS_MODE=live or when SUPABASE_URL is not a local address.
 * All customers are fictional and use example.com addresses.
 */
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { checkoutSchema, isValidGstin } from '../src/shared/checkout'
import { loadConfig } from '../server/config'
import { insertOrder, setRazorpayOrderId } from '../server/create-order'
import { db, INVOICE_BUCKET, isLocalDatabase, must } from '../server/db'
import { advanceFulfilment, getOrder, markFailed, markPaid, runPostPayment } from '../server/orders'

// ── Guards ───────────────────────────────────────────────────────────────────
const fail = (msg: string): never => {
  console.error(`\n✗ seed:orders refused — ${msg}\n`)
  process.exit(1)
}
if ((process.env.PAYMENTS_MODE ?? 'test').toLowerCase() !== 'test') fail('PAYMENTS_MODE is not "test".')
if (!isLocalDatabase()) fail(`SUPABASE_URL (${process.env.SUPABASE_URL ?? 'unset'}) is not a local database.`)
const cfg = loadConfig()
if (cfg.paymentsMode !== 'test') fail('not in test mode.')

// ── Helpers ──────────────────────────────────────────────────────────────────
const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
/** Complete a fake 14-character GSTIN body with a valid check digit. */
function gstin(body14: string) {
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const p = GSTIN_CHARS.indexOf(body14[i]) * (i % 2 === 0 ? 1 : 2)
    sum += Math.floor(p / 36) + (p % 36)
  }
  const g = body14 + GSTIN_CHARS[(36 - (sum % 36)) % 36]
  if (!isValidGstin(g)) throw new Error(`bad fake GSTIN ${g}`)
  return g
}
const rid = (prefix: string) => `${prefix}${randomBytes(7).toString('base64url').replace(/[-_]/g, 'x').slice(0, 14)}`
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000)
const at = (d: Date, plusMinutes: number) => new Date(d.getTime() + plusMinutes * 60_000).toISOString()

// Convert an IST wall-clock time `days` ago into a real instant.
function istInstant(days: number, hh: number, mm: number) {
  const now = new Date()
  const istNow = new Date(now.getTime() + 330 * 60_000) // IST = UTC+5:30
  const y = istNow.getUTCFullYear()
  const mo = istNow.getUTCMonth()
  const da = istNow.getUTCDate() - days
  return new Date(Date.UTC(y, mo, da, hh, mm) - 330 * 60_000)
}

async function backdate(orderId: string, created: Date, patch: Record<string, string | null> = {}) {
  must(await db().from('orders').update({ created_at: created.toISOString(), ...patch }).eq('id', orderId), 'backdate order')
  // Spread the order's events from its creation time, keeping their order.
  const evs = must(await db().from('order_events').select('id').eq('order_id', orderId).order('id'), 'events') as { id: number }[]
  for (const [i, e] of evs.entries()) must(await db().from('order_events').update({ created_at: at(created, i * 3) }).eq('id', e.id), 'backdate event')
}

type Person = {
  name: string
  email: string
  mobile: string
  line1: string
  line2: string
  landmark?: string
  pincode: string
  city: string
  state: string
  gst?: { gstin: string; businessName: string }
}

type Plan =
  | { kind: 'paid'; fulfilment?: ('packed' | 'shipped' | 'delivered')[]; method: string; refund?: 'full' | 'partial'; lateCapture?: boolean }
  | { kind: 'failed'; code: string }
  | { kind: 'abandoned' }
  | { kind: 'pending' }
  | { kind: 'mismatch' }

type Seed = { p: Person; qty: number; when: Date; plan: Plan }

const people: Seed[] = [
  { qty: 1, when: istInstant(0, 10, 42), plan: { kind: 'paid', method: 'upi' }, p: { name: 'Aarav Shah', email: 'aarav.shah@example.com', mobile: '9876543210', line1: 'B-204, Sample Residency', line2: 'Vesu', pincode: '395007', city: 'Surat', state: 'Gujarat' } },
  { qty: 2, when: istInstant(0, 9, 15), plan: { kind: 'paid', method: 'card' }, p: { name: 'Kavya Patel', email: 'kavya.patel@example.com', mobile: '9727001118', line1: '12, Sample Business Park', line2: 'SG Highway', landmark: 'Iscon Cross Road', pincode: '380054', city: 'Ahmedabad', state: 'Gujarat', gst: { gstin: gstin('24AAKCS1234M1Z'), businessName: 'Sample Wellness LLP' } } },
  { qty: 5, when: istInstant(0, 8, 5), plan: { kind: 'paid', method: 'netbanking' }, p: { name: 'Lakshmi Raman', email: 'accounts@lakshmi-traders.example.com', mobile: '9840012345', line1: 'No. 18, Sample Street', line2: 'T. Nagar', pincode: '600017', city: 'Chennai', state: 'Tamil Nadu', gst: { gstin: gstin('33AABFL5678K1Z'), businessName: 'Lakshmi Traders' } } },
  { qty: 2, when: istInstant(1, 19, 3), plan: { kind: 'paid', method: 'upi', fulfilment: ['packed'] }, p: { name: 'Priya Nair', email: 'priya.nair@example.com', mobile: '9447000502', line1: '7/301, Sample Lane', line2: 'Kakkanad', pincode: '682030', city: 'Ernakulam', state: 'Kerala' } },
  { qty: 1, when: istInstant(1, 13, 27), plan: { kind: 'paid', method: 'card', fulfilment: ['packed', 'shipped'] }, p: { name: 'Rohan Mehta', email: 'rohan.mehta@example.com', mobile: '9930000741', line1: '1102, Sample Towers', line2: 'Andheri West', pincode: '400053', city: 'Mumbai', state: 'Maharashtra' } },
  { qty: 1, when: istInstant(1, 11, 2), plan: { kind: 'paid', method: 'upi', lateCapture: true }, p: { name: 'Nisha Desai', email: 'nisha.desai@example.com', mobile: '9898000334', line1: '3, Sample Society', line2: 'Alkapuri', pincode: '390007', city: 'Vadodara', state: 'Gujarat' } },
  { qty: 1, when: istInstant(2, 21, 50), plan: { kind: 'failed', code: 'BAD_REQUEST_ERROR' }, p: { name: 'Imran Khan', email: 'imran.khan@example.com', mobile: '9810000007', line1: 'C-45, Sample Enclave', line2: 'Saket', pincode: '110017', city: 'New Delhi', state: 'Delhi' } },
  { qty: 3, when: istInstant(2, 11, 8), plan: { kind: 'paid', method: 'upi', fulfilment: ['packed', 'shipped', 'delivered'] }, p: { name: 'Sneha Iyer', email: 'sneha.iyer@example.com', mobile: '9620000330', line1: '22, Sample Road', line2: 'Indiranagar', pincode: '560038', city: 'Bengaluru', state: 'Karnataka' } },
  { qty: 2, when: istInstant(3, 16, 44), plan: { kind: 'paid', method: 'card', fulfilment: ['packed', 'shipped', 'delivered'] }, p: { name: 'Arjun Reddy', email: 'arjun.reddy@example.com', mobile: '9000000864', line1: 'Plot 9, Sample Colony', line2: 'Madhapur', pincode: '500081', city: 'Hyderabad', state: 'Telangana', gst: { gstin: gstin('36AAECR4321P1Z'), businessName: 'Reddy Fitness Studio Pvt Ltd' } } },
  { qty: 1, when: istInstant(4, 8, 31), plan: { kind: 'paid', method: 'upi', refund: 'full' }, p: { name: 'Meera Joshi', email: 'meera.joshi@example.com', mobile: '9325000425', line1: '5, Sample Society', line2: 'Baner', pincode: '411045', city: 'Pune', state: 'Maharashtra' } },
  { qty: 2, when: istInstant(4, 15, 12), plan: { kind: 'paid', method: 'card', refund: 'partial', fulfilment: ['packed', 'shipped', 'delivered'] }, p: { name: 'Gurpreet Kaur', email: 'gurpreet.kaur@example.com', mobile: '9815000276', line1: '44, Sample Avenue', line2: 'Model Town', pincode: '141002', city: 'Ludhiana', state: 'Punjab' } },
  { qty: 1, when: istInstant(5, 20, 18), plan: { kind: 'abandoned' }, p: { name: 'Vikram Singh', email: 'vikram.singh@example.com', mobile: '9829000613', line1: '17, Sample Nagar', line2: 'Malviya Nagar', pincode: '302017', city: 'Jaipur', state: 'Rajasthan' } },
  { qty: 1, when: istInstant(6, 12, 40), plan: { kind: 'mismatch' }, p: { name: 'Ananya Bose', email: 'ananya.bose@example.com', mobile: '9830000190', line1: '9B, Sample Lane', line2: 'Salt Lake Sector V', pincode: '700091', city: 'Kolkata', state: 'West Bengal' } },
  { qty: 1, when: minutesAgo(4), plan: { kind: 'pending' }, p: { name: 'Rahul Verma', email: 'rahul.verma@example.com', mobile: '9839000528', line1: '21, Sample Vihar', line2: 'Gomti Nagar', pincode: '226010', city: 'Lucknow', state: 'Uttar Pradesh' } },
]

// ── Reset ────────────────────────────────────────────────────────────────────
async function reset() {
  const orders = must(await db().from('orders').select('id').eq('is_test', true), 'list test orders') as { id: string }[]
  const ids = orders.map((o) => o.id)
  if (ids.length) {
    must(await db().from('invoices').delete().in('order_id', ids), 'delete invoices')
    must(await db().from('orders').delete().in('id', ids), 'delete orders')
  }
  must(await db().from('invoice_counters').delete().eq('series', 'TEST'), 'reset TEST counter')
  // Restart order numbers at VC-000001 (local Docker database only; skipped if unavailable).
  try {
    execFileSync('docker', ['exec', 'supabase_db_vedikcare', 'psql', '-U', 'postgres', '-qc', "select setval('order_no_seq', coalesce((select max(substring(order_no from 4)::int) from orders), 0) + 1, false)"], { stdio: 'ignore' })
  } catch {
    /* numbering just continues */
  }
  must(await db().from('webhook_events').delete().neq('event_id', ''), 'clear webhook events')
  // Remove stored test PDFs.
  for (const folder of ((await db().storage.from(INVOICE_BUCKET).list('', { limit: 100 })).data ?? []).map((f) => f.name)) {
    const files = (await db().storage.from(INVOICE_BUCKET).list(folder, { limit: 1000 })).data ?? []
    if (files.length) await db().storage.from(INVOICE_BUCKET).remove(files.map((f) => `${folder}/${f.name}`))
  }
  // Empty the local mailbox (Mailpit) so the seeded emails are easy to find.
  if (process.env.SMTP_URL?.includes('127.0.0.1')) await fetch('http://127.0.0.1:54324/api/v1/messages', { method: 'DELETE' }).catch(() => {})
  console.log(`  reset: removed ${ids.length} test orders`)
}

// ── Seed ─────────────────────────────────────────────────────────────────────
async function seedOne(s: Seed) {
  const data = checkoutSchema.parse({
    ...s.p,
    landmark: s.p.landmark ?? '',
    wantsGst: !!s.p.gst,
    gstin: s.p.gst?.gstin ?? '',
    businessName: s.p.gst?.businessName ?? '',
    qty: s.qty,
  })
  const order = await insertOrder(data, cfg)
  const rzpOrder = rid('order_TEST')
  await setRazorpayOrderId(order.id, rzpOrder)
  await backdate(order.id, s.when)
  const paymentId = rid('pay_TEST')
  const plan = s.plan

  if (plan.kind === 'paid') {
    if (plan.lateCapture) {
      // UPI collect timed out (failed) … then the bank captured it late → paid. Never the reverse.
      await markFailed(order.id, paymentId, 'PAYMENT_TIMEOUT', 'webhook')
    }
    const r = await markPaid({ orderId: order.id, razorpayOrderId: rzpOrder, paymentId, amountPaise: order.total_paise, currency: 'INR', method: plan.method, source: plan.lateCapture ? 'webhook' : 'seed' }, cfg)
    if (r !== 'paid') throw new Error(`expected paid, got ${r}`)
    const paidAt = at(s.when, 3)
    must(await db().from('orders').update({ paid_at: paidAt }).eq('id', order.id), 'paid_at')
    must(await db().from('invoices').update({ issued_at: paidAt }).eq('order_id', order.id), 'issued_at')
    const pp = await runPostPayment(order.id, cfg)
    if (pp !== 'done') throw new Error(`post-payment ${pp} for ${order.order_no}`)

    let minutes = 60 * 6
    for (const step of plan.fulfilment ?? []) {
      const res = await advanceFulfilment(order.id, step, 'seed@vedikcare.test', step === 'shipped' ? 'Delhivery' : undefined, step === 'shipped' ? `AWB${String(Math.floor(Math.random() * 1e10)).padStart(10, '0')}` : undefined, cfg)
      if (res !== 'ok') throw new Error(`fulfilment ${step}: ${res}`)
      must(await db().from('orders').update({ [`${step}_at`]: at(s.when, minutes) }).eq('id', order.id), 'stamp fulfilment')
      minutes += 60 * 20
    }
    if (plan.refund) {
      const amount = plan.refund === 'full' ? order.total_paise : order.unit_price_paise
      must(await db().rpc('record_refund', { p_order: order.id, p_refund_id: rid('rfnd_TEST'), p_payment_id: paymentId, p_amount_paise: amount, p_status: 'processed', p_source: 'webhook' }), 'record_refund')
    }
  } else if (plan.kind === 'failed') {
    await markFailed(order.id, paymentId, plan.code, 'webhook')
  } else if (plan.kind === 'mismatch') {
    // A payment whose amount doesn't match the order → flagged for review, NOT marked paid.
    const r = await markPaid({ orderId: order.id, razorpayOrderId: rzpOrder, paymentId, amountPaise: order.total_paise - 100, currency: 'INR', method: 'upi', source: 'webhook' }, cfg)
    if (r !== 'mismatch') throw new Error(`expected mismatch, got ${r}`)
  }
  await backdate(order.id, s.when)
  const final = (await getOrder(order.id))!
  console.log(`  ${final.order_no}  ${final.payment_status.padEnd(18)} ${final.fulfilment_status.padEnd(9)} ${final.state.padEnd(14)} ${final.gstin ? 'GSTIN' : ''}${final.needs_review ? ' REVIEW' : ''}`)
}

async function main() {
  console.log(`\nSeeding LOCAL test orders → ${process.env.SUPABASE_URL}  (invoice series ${cfg.invoiceSeries}, draft=${cfg.invoiceDraft})`)
  if (!process.argv.includes('--keep')) await reset()
  // Oldest first, so order numbers and invoice numbers rise with time.
  for (const s of [...people].sort((a, b) => a.when.getTime() - b.when.getTime())) await seedOne(s)
  const abandoned = must(await db().rpc('abandon_stale_orders', { p_minutes: 30 }), 'abandon') as number
  console.log(`  abandoned ${abandoned} stale unpaid order(s)`)
  console.log('\nDone. Local mailbox: http://127.0.0.1:54324   Admin: http://localhost:5199/admin\n')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
