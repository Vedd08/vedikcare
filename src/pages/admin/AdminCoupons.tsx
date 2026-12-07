import { useCallback, useEffect, useId, useState, type FormEvent } from 'react'
import { adminJson, ApiError } from '../../admin/client'
import { formatPaise } from '../../content/site'
import { normalizeCode } from '../../shared/coupons'
import { couponInputSchema, type CouponInput } from '../../shared/promos'
import { fromLocalInput, toLocalInput, useAdmin } from './context'
import { AdminPage, Check, Drawer, Field } from './ui'

type Coupon = {
  id: string
  code: string
  description: string
  kind: 'percent' | 'flat'
  value: number
  max_discount_paise: number | null
  min_order_paise: number
  starts_at: string | null
  ends_at: string | null
  usage_limit: number | null
  once_per_customer: boolean
  used_count: number
  active: boolean
  live: boolean
  summary: string
  discount_given_paise: number
  pending_orders: number
  created_at: string
}

/** Form state: rupees and local date-times as typed; converted to paise / ISO on save. */
type Draft = {
  code: string
  description: string
  kind: 'percent' | 'flat'
  value: string
  maxDiscount: string
  minOrder: string
  startsAt: string
  endsAt: string
  usageLimit: string
  oncePerCustomer: boolean
  active: boolean
}

const EMPTY: Draft = { code: '', description: '', kind: 'percent', value: '10', maxDiscount: '', minOrder: '', startsAt: '', endsAt: '', usageLimit: '', oncePerCustomer: false, active: true }

const rupeesToPaise = (v: string) => (v.trim() === '' ? null : Math.round(Number(v) * 100))
const paiseToRupees = (p: number | null) => (p === null || p === 0 ? '' : String(p / 100))

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
const fmtDate = (iso: string) => dateFmt.format(new Date(iso))

function toDraft(c: Coupon): Draft {
  return {
    code: c.code,
    description: c.description,
    kind: c.kind,
    value: c.kind === 'percent' ? String(c.value) : String(c.value / 100),
    maxDiscount: paiseToRupees(c.max_discount_paise),
    minOrder: paiseToRupees(c.min_order_paise),
    startsAt: toLocalInput(c.starts_at),
    endsAt: toLocalInput(c.ends_at),
    usageLimit: c.usage_limit === null ? '' : String(c.usage_limit),
    oncePerCustomer: c.once_per_customer,
    active: c.active,
  }
}

function toInput(d: Draft): unknown {
  return {
    code: d.code,
    description: d.description,
    kind: d.kind,
    value: d.kind === 'percent' ? Math.round(Number(d.value)) : rupeesToPaise(d.value),
    maxDiscountPaise: d.kind === 'percent' ? rupeesToPaise(d.maxDiscount) : null,
    minOrderPaise: rupeesToPaise(d.minOrder) ?? 0,
    startsAt: fromLocalInput(d.startsAt),
    endsAt: fromLocalInput(d.endsAt),
    usageLimit: d.usageLimit.trim() === '' ? null : Math.round(Number(d.usageLimit)),
    oncePerCustomer: d.oncePerCustomer,
    active: d.active,
  } satisfies Record<keyof CouponInput, unknown>
}

function status(c: Coupon): { label: string; style: string } {
  if (!c.active) return { label: 'Off', style: 'bg-[#EADCC8] text-muted' }
  if (c.live) return { label: 'Live', style: 'bg-[#DCEBD6] text-veg' }
  if (c.starts_at && Date.parse(c.starts_at) > Date.now()) return { label: 'Scheduled', style: 'bg-[#E4E1F5] text-[#3E3378]' }
  if (c.usage_limit !== null && c.used_count >= c.usage_limit) return { label: 'Used up', style: 'bg-[#F6D9D4] text-[#8E2B1F]' }
  return { label: 'Expired', style: 'bg-[#F6D9D4] text-[#8E2B1F]' }
}

export default function AdminCoupons() {
  const { notify, handleError } = useAdmin()
  const [coupons, setCoupons] = useState<Coupon[] | null>(null)
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null)

  const load = useCallback(async () => {
    try {
      setCoupons((await adminJson<{ coupons: Coupon[] }>('/api/admin/coupons')).coupons)
    } catch (err) {
      handleError(err, 'Could not load coupons')
    }
  }, [handleError])

  useEffect(() => {
    const t = window.setTimeout(load, 0)
    return () => clearTimeout(t)
  }, [load])

  const toggle = async (c: Coupon) => {
    try {
      await adminJson(`/api/admin/coupons/${c.id}`, { method: 'PATCH', body: JSON.stringify({ active: !c.active }) })
      notify(`${c.code} ${c.active ? 'turned off' : 'turned on'}`)
      load()
    } catch (err) {
      handleError(err, 'Could not update the coupon')
    }
  }

  const remove = async (c: Coupon) => {
    const used = c.used_count > 0 || c.pending_orders > 0
    if (!window.confirm(used ? `${c.code} is on existing orders, so it will be turned off (kept for the records). Continue?` : `Delete ${c.code}? This can’t be undone.`)) return
    try {
      const r = await adminJson<{ result: 'deleted' | 'deactivated' }>(`/api/admin/coupons/${c.id}`, { method: 'DELETE' })
      notify(r.result === 'deleted' ? `${c.code} deleted` : `${c.code} turned off (it’s on existing orders)`)
      load()
    } catch (err) {
      handleError(err, 'Could not delete the coupon')
    }
  }

  const live = coupons?.filter((c) => c.live).length ?? 0
  const given = coupons?.reduce((n, c) => n + c.discount_given_paise, 0) ?? 0
  const uses = coupons?.reduce((n, c) => n + c.used_count, 0) ?? 0

  return (
    <div className="flex min-w-0 flex-1 flex-col xl:flex-row">
      <AdminPage
        title="Coupons"
        sub="Codes customers type at checkout. The discount comes off the product price; shipping is never discounted."
        actions={
          <button type="button" className="adm-btn adm-btn-primary h-11" onClick={() => setEditing({ id: null, draft: EMPTY })}>
            + New coupon
          </button>
        }
      >
        <div className="grid grid-cols-3 gap-3.5">
          <Mini k="LIVE NOW" v={coupons ? String(live) : '…'} />
          <Mini k="TIMES USED" v={coupons ? String(uses) : '…'} sub="Paid orders" />
          <Mini k="DISCOUNT GIVEN" v={coupons ? formatPaise(given, 'never') : '…'} sub="All time" />
        </div>

        <div className="overflow-hidden rounded-[22px] border border-gold/28 bg-card">
          <div className="relative overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  {['CODE', 'DISCOUNT', 'VALID', 'USED', 'GIVEN', 'STATUS', ''].map((h, i) => (
                    <th key={i} scope="col" className={`adm-th ${h === 'USED' || h === 'GIVEN' ? 'text-right' : ''}`}>
                      {h || <span className="sr-only">Actions</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {coupons?.map((c) => {
                  const st = status(c)
                  return (
                    <tr key={c.id} className={editing?.id === c.id ? 'bg-[rgba(201,150,43,.12)]' : ''}>
                      <td className="adm-td">
                        <button type="button" onClick={() => setEditing({ id: c.id, draft: toDraft(c) })} className="cursor-pointer border-0 bg-transparent p-0 text-[14px] font-extrabold tracking-[.05em] text-brown underline underline-offset-[3px]">
                          {c.code}
                        </button>
                        {c.description && <div className="mt-0.5 max-w-[240px] truncate text-[12px] font-medium text-muted">{c.description}</div>}
                      </td>
                      <td className="adm-td min-w-[190px] !whitespace-normal">
                        <span className="font-bold">{c.summary}</span>
                        {c.once_per_customer && <div className="text-[12px] text-muted">Once per customer</div>}
                      </td>
                      <td className="adm-td text-[12.5px] text-muted">
                        {c.starts_at ? fmtDate(c.starts_at) : 'Now'} → {c.ends_at ? fmtDate(c.ends_at) : 'no end'}
                      </td>
                      <td className="adm-td text-right tabular-nums">
                        {c.used_count}
                        {c.usage_limit !== null && <span className="text-muted"> / {c.usage_limit}</span>}
                      </td>
                      <td className="adm-td text-right tabular-nums">{formatPaise(c.discount_given_paise, 'never')}</td>
                      <td className="adm-td">
                        <span className={`adm-pill ${st.style}`}>{st.label}</span>
                      </td>
                      <td className="adm-td text-right">
                        <span className="inline-flex gap-1.5">
                          <button type="button" className="adm-btn adm-btn-outline !px-3 !py-1.5 !text-[12px]" onClick={() => toggle(c)}>
                            {c.active ? 'Turn off' : 'Turn on'}
                          </button>
                          <button type="button" className="adm-btn !bg-transparent !px-2 !py-1.5 !text-[12px] text-[#8E2B1F]" onClick={() => remove(c)} aria-label={`Delete ${c.code}`}>
                            Delete
                          </button>
                        </span>
                      </td>
                    </tr>
                  )
                })}
                {coupons && !coupons.length && (
                  <tr>
                    <td colSpan={7} className="adm-td py-12 text-center text-muted">
                      No coupons yet. Create one, then show it on the website from <strong>Offers &amp; festive</strong>.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </AdminPage>

      {editing && (
        <CouponForm
          key={editing.id ?? 'new'}
          id={editing.id}
          initial={editing.draft}
          onClose={() => setEditing(null)}
          onSaved={(code) => {
            notify(editing.id ? `${code} saved` : `${code} created`)
            setEditing(null)
            load()
          }}
          onError={(err) => handleError(err, 'Could not save the coupon')}
        />
      )}
    </div>
  )
}

function Mini({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="rounded-[18px] border border-gold/28 bg-card px-4 py-3.5">
      <div className="adm-k">{k}</div>
      <div className="mt-1.5 text-[22px] font-extrabold">{v}</div>
      {sub && <div className="text-[11.5px] font-medium text-muted">{sub}</div>}
    </div>
  )
}

function CouponForm({ id, initial, onClose, onSaved, onError }: { id: string | null; initial: Draft; onClose: () => void; onSaved: (code: string) => void; onError: (err: unknown) => void }) {
  const [d, setD] = useState<Draft>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const uid = useId()
  const f = (k: string) => `${uid}-${k}`
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const parsed = couponInputSchema.safeParse(toInput(d))
    if (!parsed.success) {
      const out: Record<string, string> = {}
      for (const i of parsed.error.issues) out[String(i.path[0])] ??= i.message
      setErrors(out)
      return
    }
    setErrors({})
    setBusy(true)
    try {
      const r = await adminJson<{ coupon: { code: string } }>(id ? `/api/admin/coupons/${id}` : '/api/admin/coupons', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(parsed.data) })
      onSaved(r.coupon.code)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setErrors({ code: err.message })
      else onError(err)
    } finally {
      setBusy(false)
    }
  }

  const err = (k: string) => errors[k]
  const inv = (k: string) => (errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': `${f(k)}-err` } : {})
  // Live preview on a sample box.
  const preview = d.kind === 'percent' ? `${d.value || 0}% off${d.maxDiscount ? ` (up to ₹${d.maxDiscount})` : ''}` : `₹${d.value || 0} off`

  return (
    <Drawer title={id ? `Edit ${initial.code}` : 'New coupon'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field id={f('code')} label="Code" hint="3–20 letters or numbers. Customers type this at checkout." error={err('code')}>
          <input id={f('code')} className="adm-inp font-extrabold uppercase tracking-[.08em]" value={d.code} onChange={(e) => set('code', normalizeCode(e.target.value))} placeholder="DIWALI20" autoComplete="off" {...inv('code')} />
        </Field>
        <Field id={f('description')} label="Description (optional)" hint="Shown to the customer when the code is applied." error={err('description')}>
          <input id={f('description')} className="adm-inp" value={d.description} maxLength={120} onChange={(e) => set('description', e.target.value)} placeholder="Diwali special — 20% off" />
        </Field>
        <fieldset className="m-0 border-0 p-0">
          <legend className="co-lbl">Discount type</legend>
          <div className="flex gap-2">
            {(['percent', 'flat'] as const).map((k) => (
              <label key={k} className={`flex flex-1 cursor-pointer items-center justify-center rounded-xl border px-3 py-2.5 text-[13px] font-bold ${d.kind === k ? 'border-brown bg-brown text-[#FFF3DA]' : 'border-gold-text/30 bg-white text-body'}`}>
                <input type="radio" name={f('kind')} value={k} checked={d.kind === k} onChange={() => set('kind', k)} className="sr-only" />
                {k === 'percent' ? 'Percentage %' : 'Flat amount ₹'}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Field id={f('value')} label={d.kind === 'percent' ? 'Percent off' : 'Amount off (₹)'} error={err('value')}>
            <input id={f('value')} className="adm-inp" inputMode="decimal" value={d.value} onChange={(e) => set('value', e.target.value.replace(/[^\d.]/g, ''))} {...inv('value')} />
          </Field>
          {d.kind === 'percent' && (
            <Field id={f('maxDiscountPaise')} label="Max discount (₹)" hint="Blank = no cap" error={err('maxDiscountPaise')}>
              <input id={f('maxDiscountPaise')} className="adm-inp" inputMode="decimal" value={d.maxDiscount} onChange={(e) => set('maxDiscount', e.target.value.replace(/[^\d.]/g, ''))} {...inv('maxDiscountPaise')} />
            </Field>
          )}
        </div>
        <Field id={f('minOrderPaise')} label="Minimum order (₹)" hint="Product subtotal before the coupon. Blank = any order." error={err('minOrderPaise')}>
          <input id={f('minOrderPaise')} className="adm-inp" inputMode="decimal" value={d.minOrder} onChange={(e) => set('minOrder', e.target.value.replace(/[^\d.]/g, ''))} {...inv('minOrderPaise')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id={f('startsAt')} label="Starts" hint="Blank = now" error={err('startsAt')}>
            <input id={f('startsAt')} type="datetime-local" className="adm-inp !px-2 text-[13px]" value={d.startsAt} onChange={(e) => set('startsAt', e.target.value)} {...inv('startsAt')} />
          </Field>
          <Field id={f('endsAt')} label="Ends" hint="Blank = no end" error={err('endsAt')}>
            <input id={f('endsAt')} type="datetime-local" className="adm-inp !px-2 text-[13px]" value={d.endsAt} onChange={(e) => set('endsAt', e.target.value)} {...inv('endsAt')} />
          </Field>
        </div>
        <Field id={f('usageLimit')} label="Total uses allowed" hint="Paid orders only. Blank = unlimited." error={err('usageLimit')}>
          <input id={f('usageLimit')} className="adm-inp" inputMode="numeric" value={d.usageLimit} onChange={(e) => set('usageLimit', e.target.value.replace(/\D/g, ''))} {...inv('usageLimit')} />
        </Field>
        <Check checked={d.oncePerCustomer} onChange={(v) => set('oncePerCustomer', v)}>
          Once per customer <span className="block text-[12px] font-medium text-muted">Matched by email or mobile number.</span>
        </Check>
        <Check checked={d.active} onChange={(v) => set('active', v)}>
          Active
        </Check>
        <div className="rounded-[14px] border border-dashed border-gold-text/40 bg-white px-4 py-3 text-[13px] text-body">
          <span className="adm-k">PREVIEW</span>
          <div className="mt-1 font-extrabold tracking-[.06em] text-ink">{d.code || 'CODE'}</div>
          <div className="font-semibold">
            {preview}
            {d.minOrder ? ` on orders over ₹${d.minOrder}` : ''}
          </div>
        </div>
        <div className="flex gap-2.5">
          <button type="submit" className="adm-btn adm-btn-primary flex-1" disabled={busy}>
            {busy ? 'Saving…' : id ? 'Save changes' : 'Create coupon'}
          </button>
          <button type="button" className="adm-btn adm-btn-outline" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Drawer>
  )
}
