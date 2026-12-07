/**
 * Coupons and offers as the admin edits them and the website shows them. The zod schemas
 * are used by the admin form (browser) and again by the admin API (server). Money is paise.
 */
import { z } from 'zod'
import { COUPON_RE, normalizeCode } from './coupons.js'

export const OFFER_THEMES = ['cocoa', 'gold', 'diwali', 'holi', 'rakhi', 'navratri', 'christmas', 'newyear'] as const
export type OfferTheme = (typeof OFFER_THEMES)[number]

export const THEME_LABELS: Record<OfferTheme, string> = {
  cocoa: 'Cocoa (everyday)',
  gold: 'Gold (sale)',
  diwali: 'Diwali',
  holi: 'Holi',
  rakhi: 'Raksha Bandhan',
  navratri: 'Navratri',
  christmas: 'Christmas',
  newyear: 'New Year',
}

const isoOrNull = z
  .string()
  .nullable()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || !Number.isNaN(Date.parse(v)), 'Enter a valid date')

const dates = <T extends { startsAt: string | null; endsAt: string | null }>(v: T) => !v.startsAt || !v.endsAt || Date.parse(v.endsAt) > Date.parse(v.startsAt)

export const couponInputSchema = z
  .object({
    code: z
      .string()
      .transform(normalizeCode)
      .refine((c) => COUPON_RE.test(c), '3–20 letters or numbers'),
    description: z.string().trim().max(120).default(''),
    kind: z.enum(['percent', 'flat']),
    value: z.number().int().positive('Must be more than 0'),
    maxDiscountPaise: z.number().int().positive().nullable().default(null),
    minOrderPaise: z.number().int().min(0).default(0),
    startsAt: isoOrNull,
    endsAt: isoOrNull,
    usageLimit: z.number().int().positive().nullable().default(null),
    oncePerCustomer: z.boolean().default(false),
    active: z.boolean().default(true),
  })
  .refine((v) => v.kind !== 'percent' || v.value <= 90, { path: ['value'], message: 'At most 90%' })
  .refine(dates, { path: ['endsAt'], message: 'Must be after the start' })
export type CouponInput = z.infer<typeof couponInputSchema>

export const offerInputSchema = z
  .object({
    kind: z.enum(['offer', 'festive']),
    festival: z.string().trim().max(40).default(''),
    theme: z.enum(OFFER_THEMES),
    title: z.string().trim().min(2, 'Add a title').max(80),
    subtitle: z.string().trim().max(200).default(''),
    badge: z.string().trim().max(30).default(''),
    couponId: z.string().uuid().nullable().default(null),
    ctaLabel: z.string().trim().min(1).max(30).default('Shop now'),
    showBanner: z.boolean().default(false),
    startsAt: isoOrNull,
    endsAt: isoOrNull,
    active: z.boolean().default(true),
    sortOrder: z.number().int().min(-999).max(999).default(0),
  })
  .refine(dates, { path: ['endsAt'], message: 'Must be after the start' })
export type OfferInput = z.infer<typeof offerInputSchema>

/** GET /api/offers — what the website shows (only live offers; coupon only while it is usable). */
export type PublicOffer = {
  id: string
  kind: 'offer' | 'festive'
  festival: string
  theme: OfferTheme
  title: string
  subtitle: string
  badge: string
  ctaLabel: string
  showBanner: boolean
  endsAt: string | null
  coupon: { code: string; summary: string } | null
}

/** Checkout reads this to pre-fill a code chosen from an offer card. */
export const COUPON_PREFILL_KEY = 'vc-coupon'
