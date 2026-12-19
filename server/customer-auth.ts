/**
 * Customer sign-in: a 6-digit code by email, no password and no accounts table. Both cookies are
 * signed (HMAC) and HttpOnly; nothing new is stored in the database.
 *   vc_login    the pending sign-in: email, expiry and a keyed hash of the code (never the code itself)
 *   vc_session  the signed-in email and expiry
 * Wrong guesses are counted per pending sign-in in the rate-limit table (routes/account/verify.ts).
 */
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

export const CODE_MINUTES = 10
export const SESSION_DAYS = 60
const LOGIN = 'vc_login'
const SESSION = 'vc_session'

/** Derived from a server secret that is always set (the database key). Changing that signs everyone out. */
function key() {
  const secret = [process.env.CUSTOMER_SESSION_SECRET, process.env.SUPABASE_SERVICE_ROLE_KEY, process.env.SUPABASE_SECRET_KEY].map((v) => v?.trim()).find(Boolean)
  if (!secret) throw new Error('No server secret to sign customer sessions with')
  return createHmac('sha256', secret).update('vedikcare/customer-session/v1').digest()
}
const mac = (purpose: string, value: string) => createHmac('sha256', key()).update(`${purpose}|${value}`).digest('base64url')
const same = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)]
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Signed for one purpose, so a pending sign-in can never be used as a session. */
function seal(purpose: string, data: object) {
  const body = Buffer.from(JSON.stringify(data)).toString('base64url')
  return `${body}.${mac(purpose, body)}`
}
function open<T extends { exp: number }>(purpose: string, raw: string | null, now: number): T | null {
  const [body, sig, extra] = raw?.split('.') ?? []
  if (!body || !sig || extra !== undefined || !same(sig, mac(purpose, body))) return null
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString()) as T
    return data.exp > now ? data : null
  } catch {
    return null
  }
}

function readCookie(request: Request, name: string) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim()
  }
  return null
}

function cookie(request: Request, name: string, value: string, maxAge: number) {
  const host = new URL(request.url).hostname
  const secure = host === 'localhost' || host === '127.0.0.1' ? '' : '; Secure'
  return `${name}=${value}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
}

type Pending = { email: string; nonce: string; hash: string; exp: number }
const codeHash = (p: Pick<Pending, 'email' | 'nonce'>, code: string) => mac('code', `${p.email}|${p.nonce}|${code}`)

/** A new code for this email, and the cookie that lets this browser (only) use it. */
export function startLogin(request: Request, email: string, now = Date.now()) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const nonce = randomBytes(16).toString('hex')
  const pending: Pending = { email, nonce, hash: codeHash({ email, nonce }, code), exp: now + CODE_MINUTES * 60_000 }
  return { code, nonce, cookie: cookie(request, LOGIN, seal('login', pending), CODE_MINUTES * 60) }
}

export const pendingLogin = (request: Request, now = Date.now()) => open<Pending>('login', readCookie(request, LOGIN), now)
export const codeMatches = (p: Pending, code: string) => same(codeHash(p, code), p.hash)

export const clearLogin = (request: Request) => cookie(request, LOGIN, '', 0)
export const clearSession = (request: Request) => cookie(request, SESSION, '', 0)
export const sessionCookie = (request: Request, email: string, now = Date.now()) =>
  cookie(request, SESSION, seal('session', { email, exp: now + SESSION_DAYS * 86_400_000 }), SESSION_DAYS * 86_400)

/** The signed-in customer's email, or null. */
export const customerEmail = (request: Request, now = Date.now()) => open<{ email: string; exp: number }>('session', readCookie(request, SESSION), now)?.email ?? null
