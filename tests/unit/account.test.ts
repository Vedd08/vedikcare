import { beforeEach, describe, expect, it, vi } from 'vitest'

const hits = new Map<string, number>()
const mails: { to: string[]; text: string; subject: string }[] = []
const queries: [string, unknown][] = []
let rows: unknown[] = []

vi.mock('../../server/rate-limit', () => ({
  clientIp: () => '1.2.3.4',
  allow: async (scope: string, value: string, limit: number) => {
    const n = (hits.get(scope + value) ?? 0) + 1
    hits.set(scope + value, n)
    return n <= limit
  },
}))
vi.mock('../../server/mail', () => ({
  mailTransport: () => 'resend',
  sendMail: async (m: (typeof mails)[number]) => void mails.push(m),
}))
vi.mock('../../server/db', () => {
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => (queries.push([c, v]), q),
    in: () => q,
    order: () => q,
    limit: async () => ({ data: rows, error: null }),
  }
  return { db: () => ({ from: () => q }), must: (r: { data: unknown }) => r.data }
})

const inserted: { email: string }[] = []
vi.mock('../../server/create-order', () => ({
  insertOrder: async (d: { email: string }) => {
    inserted.push(d)
    throw new Error('stop here')
  },
  setRazorpayOrderId: async () => {},
}))

const { dispatch } = await import('../../server/router')

const call = (path: string, method: string, opts: { body?: unknown; cookie?: string; host?: string } = {}) =>
  dispatch(
    new Request(`https://${opts.host ?? 'www.vedikcare.in'}/api/${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(opts.cookie ? { cookie: opts.cookie } : {}) },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    }),
  )
const cookieFrom = (r: Response, name: string) => r.headers.getSetCookie().find((c) => c.startsWith(`${name}=`))!.split(';')[0]!
const lastCode = () => /\b(\d{6})\b/.exec(mails.at(-1)!.text)![1]!
const wrong = (code: string) => (code === '000000' ? '111111' : '000000')

async function begin(email = 'a@example.com') {
  const r = await call('account/code', 'POST', { body: { email } })
  expect(r.status).toBe(200)
  return { cookie: cookieFrom(r, 'vc_login'), code: lastCode(), raw: r }
}
async function signIn(email = 'a@example.com') {
  const { cookie, code } = await begin(email)
  return cookieFrom(await call('account/verify', 'POST', { body: { code }, cookie }), 'vc_session')
}

beforeEach(() => {
  hits.clear()
  mails.length = 0
  queries.length = 0
  rows = []
  vi.useRealTimers()
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'unit-test-key')
  vi.stubEnv('PAYMENTS_MODE', 'test')
  vi.stubEnv('RAZORPAY_KEY_ID', '')
})

describe('customer sign-in', () => {
  it('emails a code and signs in with it', async () => {
    const { cookie, code, raw } = await begin(' A@Example.com ')
    expect(mails[0]!.to).toEqual(['a@example.com'])
    expect(mails[0]!.subject).not.toContain(code)
    expect(raw.headers.getSetCookie()[0]).toMatch(/HttpOnly; SameSite=Lax; .*Secure/)
    // Neither the answer nor the cookie gives the code away.
    expect(await raw.text()).not.toContain(code)
    expect(Buffer.from(cookie.split('=')[1]!.split('.')[0]!, 'base64url').toString()).not.toContain(code)

    const r = await call('account/verify', 'POST', { body: { code }, cookie })
    expect(await r.json()).toEqual({ email: 'a@example.com' })
    const me = await call('account', 'GET', { cookie: cookieFrom(r, 'vc_session') })
    expect(await me.json()).toEqual({ email: 'a@example.com' })
  })

  it('rejects a bad email', async () => {
    expect((await call('account/code', 'POST', { body: { email: 'nope' } })).status).toBe(400)
    expect(mails).toHaveLength(0)
  })

  it('allows five guesses, then not even the right code', async () => {
    const { cookie, code } = await begin()
    for (let i = 0; i < 5; i++) expect((await call('account/verify', 'POST', { body: { code: wrong(code) }, cookie })).status).toBe(400)
    expect((await call('account/verify', 'POST', { body: { code }, cookie })).status).toBe(429)
  })

  it('a code works once, only with its own cookie, and expires', async () => {
    const { cookie, code } = await begin()
    expect((await call('account/verify', 'POST', { body: { code } })).status).toBe(410)
    expect((await call('account/verify', 'POST', { body: { code }, cookie })).status).toBe(200)
    expect((await call('account/verify', 'POST', { body: { code }, cookie })).status).toBe(410)
    const late = await begin()
    vi.useFakeTimers({ now: Date.now() + 11 * 60_000, toFake: ['Date'] })
    expect((await call('account/verify', 'POST', { body: { code: late.code }, cookie: late.cookie })).status).toBe(410)
  })

  it('sends at most five codes an hour to one address', async () => {
    for (let i = 0; i < 5; i++) await begin()
    expect((await call('account/code', 'POST', { body: { email: 'a@example.com' } })).status).toBe(429)
  })
})

describe('session cookie', () => {
  it('cannot be forged, edited, or made from a pending sign-in', async () => {
    const session = await signIn()
    const [name, value] = session.split('=') as [string, string]
    const sig = value.split('.')[1]!
    const other = Buffer.from(JSON.stringify({ email: 'victim@example.com', exp: Date.now() + 1e9 })).toString('base64url')
    const pending = (await begin('victim@example.com')).cookie.replace('vc_login=', '')
    for (const bad of [`${other}.${sig}`, `${other}.`, other, pending, `${value}.x`]) {
      expect(await (await call('account', 'GET', { cookie: `${name}=${bad}` })).json()).toEqual({ email: null })
    }
  })

  it('ends after 60 days, and on sign out', async () => {
    const out = await call('account', 'DELETE')
    expect(out.headers.getSetCookie().every((c) => c.includes('Max-Age=0'))).toBe(true)
    const session = await signIn()
    vi.useFakeTimers({ now: Date.now() + 61 * 86_400_000, toFake: ['Date'] })
    expect(await (await call('account', 'GET', { cookie: session })).json()).toEqual({ email: null })
  })
})

describe('my orders', () => {
  const row = {
    order_no: 'VC-000200', public_token: 'f'.repeat(48), created_at: '2026-12-19T09:05:00Z', qty: 1, total_paise: 223920, payment_status: 'cod',
    fulfilment_status: 'shipped', packed_at: null, shipped_at: null, delivered_at: null, courier_status: 'OUT FOR DELIVERY', courier_etd: '2026-12-21T12:00:00Z',
  }

  it('needs a sign-in', async () => {
    expect((await call('account/orders', 'GET')).status).toBe(401)
    expect(queries).toEqual([])
  })

  it('asks only for the signed-in email and shows the courier status', async () => {
    rows = [row, { ...row, courier_status: 'RTO INITIATED' }]
    const { orders } = (await (await call('account/orders', 'GET', { cookie: await signIn() })).json()) as { orders: Record<string, unknown>[] }
    expect(queries).toEqual([['email', 'a@example.com']])
    expect(orders[0]).toMatchObject({ orderNo: 'VC-000200', courierStatus: 'Out for delivery', problem: false })
    expect(orders[1]).toMatchObject({ courierStatus: null, courierEtd: null, problem: true })
  })
})

describe('ordering', () => {
  const order = {
    email: 'someone-else@example.com', mobile: '9876543210', name: 'Test Person', line1: '12 A Tower', line2: 'MG Road', pincode: '395007', city: 'Surat', state: 'Gujarat', qty: 1,
    paymentMethod: 'cod',
  }

  it('is refused without a sign-in, whatever the browser sends', async () => {
    const r = await call('orders/create', 'POST', { body: order })
    expect(r.status).toBe(401)
    expect(await r.json()).toMatchObject({ signIn: true })
    expect(inserted).toEqual([])
  })

  it('always uses the signed-in email', async () => {
    vi.stubEnv('SHADOWFAX_TOKEN', '')
    await call('orders/create', 'POST', { body: order, cookie: await signIn() })
    expect(inserted).toHaveLength(1)
    expect(inserted[0]!.email).toBe('a@example.com')
  })
})
