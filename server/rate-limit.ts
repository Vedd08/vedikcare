/**
 * Fixed-window rate limits (database function hit_rate_limit). Keys are salted hashes, so
 * raw IPs are never stored. The cron job purges old windows.
 */
import { createHash } from 'node:crypto'
import { db, must } from './db.js'

/** Client IP: Vercel sets x-forwarded-for (first entry = the client). */
export const clientIp = (request: Request) => request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'

const hashKey = (scope: string, value: string) =>
  `${scope}:${createHash('sha256').update(`${process.env.RATE_LIMIT_SALT ?? ''}|${scope}|${value}`).digest('hex').slice(0, 32)}`

/** true = allowed; false = over the limit for this window. */
export async function allow(scope: string, value: string, limit: number, windowSeconds: number) {
  return must(await db().rpc('hit_rate_limit', { p_key: hashKey(scope, value), p_limit: limit, p_window_seconds: windowSeconds }), 'hit_rate_limit') as boolean
}
