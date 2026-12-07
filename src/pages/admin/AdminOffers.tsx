import { useCallback, useEffect, useId, useState, type FormEvent } from 'react'
import { adminJson } from '../../admin/client'
import { OfferCard } from '../../components/offers/OfferCard'
import { describeCoupon } from '../../shared/coupons'
import { OFFER_THEMES, offerInputSchema, THEME_LABELS, type OfferInput, type OfferTheme, type PublicOffer } from '../../shared/promos'
import { fromLocalInput, toLocalInput, useAdmin } from './context'
import { AdminPage, Check, Drawer, Field } from './ui'

type Offer = {
  id: string
  kind: 'offer' | 'festive'
  festival: string
  theme: OfferTheme
  title: string
  subtitle: string
  badge: string
  coupon_id: string | null
  cta_label: string
  show_banner: boolean
  starts_at: string | null
  ends_at: string | null
  active: boolean
  sort_order: number
  live: boolean
  coupon: { id: string; code: string; active: boolean } | null
}
type CouponOption = { id: string; code: string; live: boolean; summary: string; description: string; kind: 'percent' | 'flat'; value: number; max_discount_paise: number | null; min_order_paise: number }

type Draft = {
  kind: 'offer' | 'festive'
  festival: string
  theme: OfferTheme
  title: string
  subtitle: string
  badge: string
  couponId: string
  ctaLabel: string
  showBanner: boolean
  startsAt: string
  endsAt: string
  active: boolean
  sortOrder: string
}

/** Festivals with a suggested theme, so a festive offer is two clicks. */
const FESTIVALS: { name: string; theme: OfferTheme }[] = [
  { name: 'Diwali', theme: 'diwali' },
  { name: 'Holi', theme: 'holi' },
  { name: 'Raksha Bandhan', theme: 'rakhi' },
  { name: 'Navratri', theme: 'navratri' },
  { name: 'Christmas', theme: 'christmas' },
  { name: 'New Year', theme: 'newyear' },
]

const EMPTY: Draft = { kind: 'festive', festival: 'Diwali', theme: 'diwali', title: '', subtitle: '', badge: '', couponId: '', ctaLabel: 'Shop now', showBanner: false, startsAt: '', endsAt: '', active: true, sortOrder: '0' }

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

const toDraft = (o: Offer): Draft => ({
  kind: o.kind,
  festival: o.festival,
  theme: o.theme,
  title: o.title,
  subtitle: o.subtitle,
  badge: o.badge,
  couponId: o.coupon_id ?? '',
  ctaLabel: o.cta_label,
  showBanner: o.show_banner,
  startsAt: toLocalInput(o.starts_at),
  endsAt: toLocalInput(o.ends_at),
  active: o.active,
  sortOrder: String(o.sort_order),
})

const toInput = (d: Draft) =>
  ({
    kind: d.kind,
    festival: d.festival,
    theme: d.theme,
    title: d.title,
    subtitle: d.subtitle,
    badge: d.badge,
    couponId: d.couponId || null,
    ctaLabel: d.ctaLabel,
    showBanner: d.showBanner,
    startsAt: fromLocalInput(d.startsAt),
    endsAt: fromLocalInput(d.endsAt),
    active: d.active,
    sortOrder: Number(d.sortOrder) || 0,
  }) satisfies Record<keyof OfferInput, unknown>

function status(o: Offer) {
  if (!o.active) return { label: 'Off', style: 'bg-[#EADCC8] text-muted' }
  if (o.live) return { label: 'On website', style: 'bg-[#DCEBD6] text-veg' }
  if (o.starts_at && Date.parse(o.starts_at) > Date.now()) return { label: 'Scheduled', style: 'bg-[#E4E1F5] text-[#3E3378]' }
  return { label: 'Ended', style: 'bg-[#F6D9D4] text-[#8E2B1F]' }
}

export default function AdminOffers() {
  const { notify, handleError } = useAdmin()
  const [offers, setOffers] = useState<Offer[] | null>(null)
  const [coupons, setCoupons] = useState<CouponOption[]>([])
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null)

  const load = useCallback(async () => {
    try {
      const [o, c] = await Promise.all([adminJson<{ offers: Offer[] }>('/api/admin/offers'), adminJson<{ coupons: CouponOption[] }>('/api/admin/coupons')])
      setOffers(o.offers)
      setCoupons(c.coupons)
    } catch (err) {
      handleError(err, 'Could not load offers')
    }
  }, [handleError])

  useEffect(() => {
    const t = window.setTimeout(load, 0)
    return () => clearTimeout(t)
  }, [load])

  const toggle = async (o: Offer) => {
    try {
      await adminJson(`/api/admin/offers/${o.id}`, { method: 'PATCH', body: JSON.stringify({ active: !o.active }) })
      notify(o.active ? 'Offer hidden from the website' : 'Offer turned on')
      load()
    } catch (err) {
      handleError(err, 'Could not update the offer')
    }
  }
  const remove = async (o: Offer) => {
    if (!window.confirm(`Delete “${o.title}”? The coupon (if any) is kept.`)) return
    try {
      await adminJson(`/api/admin/offers/${o.id}`, { method: 'DELETE' })
      notify('Offer deleted')
      load()
    } catch (err) {
      handleError(err, 'Could not delete the offer')
    }
  }

  const live = offers?.filter((o) => o.live) ?? []

  return (
    <div className="flex min-w-0 flex-1 flex-col xl:flex-row">
      <AdminPage
        title="Offers & festive"
        sub={
          <>
            Cards shown on the homepage above the shop, and an optional banner at the top.{' '}
            <a href="/#offers" target="_blank" rel="noopener" className="font-bold text-brown">
              See them live ↗
            </a>
          </>
        }
        actions={
          <button type="button" className="adm-btn adm-btn-primary h-11" onClick={() => setEditing({ id: null, draft: EMPTY })}>
            + New offer
          </button>
        }
      >
        {offers && !offers.length && (
          <div className="rounded-[22px] border border-dashed border-gold-text/40 bg-card p-8 text-center">
            <h2 className="m-0 font-display text-[24px] font-extrabold">No offers yet</h2>
            <p className="mx-auto mt-2 max-w-[48ch] text-sm text-body">Create a festive offer (Diwali, Holi, Rakhi…) or an everyday one. Attach a coupon so customers can copy its code straight from the card.</p>
            <button type="button" className="adm-btn adm-btn-primary mt-4" onClick={() => setEditing({ id: null, draft: EMPTY })}>
              Create the first offer
            </button>
          </div>
        )}

        {offers && offers.length > 0 && (
          <>
            <p className="m-0 text-[13px] font-semibold text-body">
              {live.length ? `${live.length} on the website now${live.some((o) => o.show_banner) ? ' · banner on' : ''}.` : 'Nothing is on the website right now.'} Lower “order” numbers show first; festive offers lead.
            </p>
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {offers.map((o) => {
                const st = status(o)
                return (
                  <div key={o.id} className={`flex flex-col gap-3 rounded-[24px] border bg-card p-3 ${editing?.id === o.id ? 'border-brown' : 'border-gold/28'}`}>
                    <div className={o.live ? '' : 'opacity-70 saturate-[.7]'}>
                      <OfferCard offer={asPublic(o, coupons)} preview />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pb-1">
                      <span className={`adm-pill ${st.style}`}>{st.label}</span>
                      {o.show_banner && <span className="adm-pill bg-[#FBE7B8] text-[#6B4A06]">Banner</span>}
                      {o.coupon && !o.coupon.active && <span className="adm-pill bg-[#F6D9D4] text-[#8E2B1F]">Coupon off</span>}
                      <span className="text-[12px] font-medium text-muted">
                        {o.starts_at ? dateFmt.format(new Date(o.starts_at)) : 'Now'} → {o.ends_at ? dateFmt.format(new Date(o.ends_at)) : 'no end'}
                      </span>
                      <span className="ml-auto inline-flex gap-1.5">
                        <button type="button" className="adm-btn adm-btn-soft !px-3 !py-1.5 !text-[12px]" onClick={() => setEditing({ id: o.id, draft: toDraft(o) })}>
                          Edit
                        </button>
                        <button type="button" className="adm-btn adm-btn-outline !px-3 !py-1.5 !text-[12px]" onClick={() => toggle(o)}>
                          {o.active ? 'Hide' : 'Show'}
                        </button>
                        <button type="button" className="adm-btn !bg-transparent !px-2 !py-1.5 !text-[12px] text-[#8E2B1F]" onClick={() => remove(o)} aria-label={`Delete ${o.title}`}>
                          Delete
                        </button>
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </AdminPage>

      {editing && (
        <OfferForm
          key={editing.id ?? 'new'}
          id={editing.id}
          initial={editing.draft}
          coupons={coupons}
          onClose={() => setEditing(null)}
          onSaved={() => {
            notify(editing.id ? 'Offer saved' : 'Offer created')
            setEditing(null)
            load()
          }}
          onError={(err) => handleError(err, 'Could not save the offer')}
        />
      )}
    </div>
  )
}

function couponFor(id: string | null, coupons: CouponOption[]): PublicOffer['coupon'] {
  const c = id ? coupons.find((x) => x.id === id) : null
  if (!c) return null
  return { code: c.code, summary: c.description || describeCoupon({ kind: c.kind, value: c.value, maxDiscountPaise: c.max_discount_paise, minOrderPaise: c.min_order_paise }) }
}

const asPublic = (o: Offer, coupons: CouponOption[]): PublicOffer => ({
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
  coupon: couponFor(o.coupon_id, coupons),
})

function OfferForm({ id, initial, coupons, onClose, onSaved, onError }: { id: string | null; initial: Draft; coupons: CouponOption[]; onClose: () => void; onSaved: () => void; onError: (e: unknown) => void }) {
  const [d, setD] = useState<Draft>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const uid = useId()
  const f = (k: string) => `${uid}-${k}`
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))
  const inv = (k: string) => (errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': `${f(k)}-err` } : {})

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const parsed = offerInputSchema.safeParse(toInput(d))
    if (!parsed.success) {
      const out: Record<string, string> = {}
      for (const i of parsed.error.issues) out[String(i.path[0])] ??= i.message
      setErrors(out)
      return
    }
    setErrors({})
    setBusy(true)
    try {
      await adminJson(id ? `/api/admin/offers/${id}` : '/api/admin/offers', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(parsed.data) })
      onSaved()
    } catch (err) {
      onError(err)
    } finally {
      setBusy(false)
    }
  }

  const preview: PublicOffer = {
    id: 'preview',
    kind: d.kind,
    festival: d.festival,
    theme: d.theme,
    title: d.title || 'Your offer title',
    subtitle: d.subtitle,
    badge: d.badge,
    ctaLabel: d.ctaLabel,
    showBanner: d.showBanner,
    endsAt: fromLocalInput(d.endsAt),
    coupon: couponFor(d.couponId || null, coupons),
  }

  return (
    <Drawer title={id ? 'Edit offer' : 'New offer'} onClose={onClose}>
      <div className="adm-k">LIVE PREVIEW</div>
      <OfferCard offer={preview} preview />
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <fieldset className="m-0 border-0 p-0">
          <legend className="co-lbl">Type</legend>
          <div className="flex gap-2">
            {(['festive', 'offer'] as const).map((k) => (
              <label key={k} className={`flex flex-1 cursor-pointer items-center justify-center rounded-xl border px-3 py-2.5 text-[13px] font-bold ${d.kind === k ? 'border-brown bg-brown text-[#FFF3DA]' : 'border-gold-text/30 bg-white text-body'}`}>
                <input type="radio" name={f('kind')} checked={d.kind === k} onChange={() => setD((p) => ({ ...p, kind: k, theme: k === 'offer' && p.kind === 'festive' ? 'gold' : p.theme }))} className="sr-only" />
                {k === 'festive' ? 'Festive offer' : 'Everyday offer'}
              </label>
            ))}
          </div>
        </fieldset>

        {d.kind === 'festive' && (
          <Field id={f('festival')} label="Festival" error={errors.festival}>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {FESTIVALS.map((x) => (
                <button key={x.name} type="button" aria-pressed={d.festival === x.name} onClick={() => setD((p) => ({ ...p, festival: x.name, theme: x.theme }))} className={`cursor-pointer rounded-full border px-3 py-1.5 text-[12px] font-bold ${d.festival === x.name ? 'border-brown bg-brown text-[#FFF3DA]' : 'border-gold-text/30 bg-white text-body'}`}>
                  {x.name}
                </button>
              ))}
            </div>
            <input id={f('festival')} className="adm-inp" value={d.festival} maxLength={40} onChange={(e) => set('festival', e.target.value)} placeholder="Or type one: Ganesh Chaturthi, Eid, Pongal…" />
          </Field>
        )}

        <Field id={f('theme')} label="Card theme" error={errors.theme}>
          <select id={f('theme')} className="adm-inp" value={d.theme} onChange={(e) => set('theme', e.target.value as OfferTheme)}>
            {OFFER_THEMES.map((t) => (
              <option key={t} value={t}>
                {THEME_LABELS[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field id={f('title')} label="Title" error={errors.title}>
          <input id={f('title')} className="adm-inp" value={d.title} maxLength={80} onChange={(e) => set('title', e.target.value)} placeholder="Light up Diwali with 20% off" {...inv('title')} />
        </Field>
        <Field id={f('subtitle')} label="Subtitle (optional)" error={errors.subtitle}>
          <textarea id={f('subtitle')} className="adm-inp !h-auto py-2.5" rows={2} maxLength={200} value={d.subtitle} onChange={(e) => set('subtitle', e.target.value)} placeholder="Gift a month of protein to the people you love." />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id={f('badge')} label="Badge" hint="e.g. 20% OFF" error={errors.badge}>
            <input id={f('badge')} className="adm-inp" value={d.badge} maxLength={30} onChange={(e) => set('badge', e.target.value)} />
          </Field>
          <Field id={f('ctaLabel')} label="Button text" error={errors.ctaLabel}>
            <input id={f('ctaLabel')} className="adm-inp" value={d.ctaLabel} maxLength={30} onChange={(e) => set('ctaLabel', e.target.value)} {...inv('ctaLabel')} />
          </Field>
        </div>
        <Field id={f('couponId')} label="Coupon shown on the card" hint={coupons.length ? 'Customers copy it; checkout fills it in.' : 'Create a coupon first (Coupons page).'} error={errors.couponId}>
          <select id={f('couponId')} className="adm-inp" value={d.couponId} onChange={(e) => set('couponId', e.target.value)}>
            <option value="">No coupon</option>
            {coupons.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.summary}
                {c.live ? '' : ' (not live)'}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id={f('startsAt')} label="Show from" hint="Blank = now" error={errors.startsAt}>
            <input id={f('startsAt')} type="datetime-local" className="adm-inp !px-2 text-[13px]" value={d.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
          </Field>
          <Field id={f('endsAt')} label="Show until" hint="Countdown shows in the last 14 days" error={errors.endsAt}>
            <input id={f('endsAt')} type="datetime-local" className="adm-inp !px-2 text-[13px]" value={d.endsAt} onChange={(e) => set('endsAt', e.target.value)} {...inv('endsAt')} />
          </Field>
        </div>
        <Field id={f('sortOrder')} label="Order" hint="Lower shows first" error={errors.sortOrder}>
          <input id={f('sortOrder')} className="adm-inp" inputMode="numeric" value={d.sortOrder} onChange={(e) => set('sortOrder', e.target.value.replace(/[^\d-]/g, ''))} />
        </Field>
        <Check checked={d.showBanner} onChange={(v) => set('showBanner', v)}>
          Also show in the top banner <span className="block text-[12px] font-medium text-muted">One banner at a time: the first live offer with this ticked.</span>
        </Check>
        <Check checked={d.active} onChange={(v) => set('active', v)}>
          Active
        </Check>
        <div className="flex gap-2.5">
          <button type="submit" className="adm-btn adm-btn-primary flex-1" disabled={busy}>
            {busy ? 'Saving…' : id ? 'Save changes' : 'Create offer'}
          </button>
          <button type="button" className="adm-btn adm-btn-outline" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Drawer>
  )
}
