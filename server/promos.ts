/**
 * Coupons and offers: admin CRUD and the public offers feed (server only).
 */
import { describeCoupon } from '../src/shared/coupons.js'
import type { CouponInput, OfferInput, PublicOffer } from '../src/shared/promos.js'
import { isLive, ruleOf } from './coupons.js'
import { db, must } from './db.js'
import type { CouponRow, OfferRow } from './types.js'

const couponCols = (v: CouponInput) => ({
  code: v.code,
  description: v.description,
  kind: v.kind,
  value: v.value,
  max_discount_paise: v.kind === 'percent' ? v.maxDiscountPaise : null,
  min_order_paise: v.minOrderPaise,
  starts_at: v.startsAt,
  ends_at: v.endsAt,
  usage_limit: v.usageLimit,
  once_per_customer: v.oncePerCustomer,
  active: v.active,
})

const offerCols = (v: OfferInput) => ({
  kind: v.kind,
  festival: v.kind === 'festive' ? v.festival : '',
  theme: v.theme,
  title: v.title,
  subtitle: v.subtitle,
  badge: v.badge,
  coupon_id: v.couponId,
  cta_label: v.ctaLabel,
  show_banner: v.showBanner,
  starts_at: v.startsAt,
  ends_at: v.endsAt,
  active: v.active,
  sort_order: v.sortOrder,
})

/** Postgres unique violation → a friendly message for the form. */
const isDuplicate = (e: { code?: string } | null) => e?.code === '23505'

export type CouponWithStats = CouponRow & { live: boolean; summary: string; discount_given_paise: number; pending_orders: number }

export async function listCoupons(): Promise<CouponWithStats[]> {
  const coupons = must(await db().from('coupons').select('*').order('created_at', { ascending: false }), 'list coupons') as CouponRow[]
  if (coupons.length === 0) return []
  // Discount actually given (paid / refunded orders) per coupon.
  const used = must(
    await db()
      .from('orders')
      .select('coupon_id, coupon_discount_paise, payment_status')
      .not('coupon_id', 'is', null)
      .in('payment_status', ['paid', 'cod', 'refunded', 'partially_refunded', 'created']),
    'coupon usage',
  ) as { coupon_id: string; coupon_discount_paise: number; payment_status: string }[]
  const given = new Map<string, number>()
  const pending = new Map<string, number>()
  for (const o of used) {
    if (o.payment_status === 'created') pending.set(o.coupon_id, (pending.get(o.coupon_id) ?? 0) + 1)
    else given.set(o.coupon_id, (given.get(o.coupon_id) ?? 0) + o.coupon_discount_paise)
  }
  return coupons.map((c) => ({
    ...c,
    live: isLive(c),
    summary: describeCoupon(ruleOf(c)),
    discount_given_paise: given.get(c.id) ?? 0,
    pending_orders: pending.get(c.id) ?? 0,
  }))
}

export async function createCoupon(v: CouponInput, by: string) {
  const r = await db().from('coupons').insert({ ...couponCols(v), created_by: by }).select('*').single()
  if (isDuplicate(r.error)) return { error: `A coupon called ${v.code} already exists.` } as const
  return { coupon: must(r, 'create coupon') as CouponRow } as const
}

export async function updateCoupon(id: string, v: CouponInput) {
  const r = await db().from('coupons').update(couponCols(v)).eq('id', id).select('*').maybeSingle()
  if (isDuplicate(r.error)) return { error: `A coupon called ${v.code} already exists.` } as const
  const coupon = must(r, 'update coupon') as CouponRow | null
  return coupon ? ({ coupon } as const) : ({ error: 'Coupon not found', status: 404 } as const)
}

export async function setCouponActive(id: string, active: boolean) {
  const c = must(await db().from('coupons').update({ active }).eq('id', id).select('*').maybeSingle(), 'toggle coupon') as CouponRow | null
  return c
}

/** Delete a coupon nobody has used; one already on an order is deactivated instead (kept for the record). */
export async function deleteCoupon(id: string): Promise<'deleted' | 'deactivated' | 'not_found'> {
  const orders = await db().from('orders').select('id', { count: 'exact', head: true }).eq('coupon_id', id)
  if (orders.error) throw new Error(`coupon orders: ${orders.error.message}`)
  if ((orders.count ?? 0) > 0) {
    return (await setCouponActive(id, false)) ? 'deactivated' : 'not_found'
  }
  const r = must(await db().from('coupons').delete().eq('id', id).select('id'), 'delete coupon') as { id: string }[]
  return r.length ? 'deleted' : 'not_found'
}

export type OfferWithCoupon = OfferRow & { coupon: Pick<CouponRow, 'id' | 'code' | 'active'> | null; live: boolean }

const offerLive = (o: OfferRow, now = Date.now()) => o.active && (!o.starts_at || Date.parse(o.starts_at) <= now) && (!o.ends_at || Date.parse(o.ends_at) > now)

export async function listOffers(): Promise<OfferWithCoupon[]> {
  const rows = must(
    await db().from('offers').select('*, coupon:coupons(id, code, active)').order('sort_order').order('created_at', { ascending: false }),
    'list offers',
  ) as (OfferRow & { coupon: OfferWithCoupon['coupon'] })[]
  return rows.map((o) => ({ ...o, live: offerLive(o) }))
}

export async function createOffer(v: OfferInput, by: string) {
  return must(await db().from('offers').insert({ ...offerCols(v), created_by: by }).select('*').single(), 'create offer') as OfferRow
}

export async function updateOffer(id: string, v: OfferInput) {
  return must(await db().from('offers').update(offerCols(v)).eq('id', id).select('*').maybeSingle(), 'update offer') as OfferRow | null
}

export async function setOfferActive(id: string, active: boolean) {
  return must(await db().from('offers').update({ active }).eq('id', id).select('*').maybeSingle(), 'toggle offer') as OfferRow | null
}

export async function deleteOffer(id: string) {
  const r = must(await db().from('offers').delete().eq('id', id).select('id'), 'delete offer') as { id: string }[]
  return r.length > 0
}

/** Live offers for the website, festive first then by sort order. */
export async function publicOffers(now = Date.now()): Promise<PublicOffer[]> {
  const iso = new Date(now).toISOString()
  const rows = must(
    await db()
      .from('offers')
      .select('*, coupon:coupons(*)')
      .eq('active', true)
      .or(`starts_at.is.null,starts_at.lte.${iso}`)
      .or(`ends_at.is.null,ends_at.gt.${iso}`)
      .order('sort_order')
      .order('created_at', { ascending: false })
      .limit(12),
    'public offers',
  ) as (OfferRow & { coupon: CouponRow | null })[]
  return rows
    .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'festive' ? -1 : 1))
    .map((o) => ({
      id: o.id,
      kind: o.kind,
      festival: o.festival,
      theme: o.theme,
      title: o.title,
      subtitle: o.subtitle,
      badge: o.badge,
      ctaLabel: o.cta_label,
      showBanner: o.show_banner,
      endsAt: o.ends_at,
      coupon: o.coupon && isLive(o.coupon, now) ? { code: o.coupon.code, summary: o.coupon.description || describeCoupon(ruleOf(o.coupon)) } : null,
    }))
}
