import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { assets, DISCOUNT_PERCENT, formatPaise, site } from '../content/site'
import { Logo } from '../components/ui/Logo'
import { COURIER_SERVICEABILITY, WHATSAPP_ENABLED } from '../lib/features'
import { SHIPPING } from '../lib/shipping'
import { checkoutSchema, fieldErrors, normalizeMobile, type CheckoutField } from '../shared/checkout'
import { computeTotals, shippingLabel } from '../shared/pricing'
import { STATE_NAMES } from '../shared/states'
import { PRODUCT_SKU, useCart } from '../store/cart'
import { useUi } from '../store/ui'
import './checkout.css'

type Form = Record<CheckoutField, string>
const EMPTY: Form = { email: '', mobile: '', name: '', line1: '', line2: '', landmark: '', pincode: '', city: '', state: '', gstin: '', businessName: '' }
const DRAFT_KEY = 'vc-checkout-draft'
const FIELD_ORDER: CheckoutField[] = ['email', 'mobile', 'name', 'line1', 'line2', 'landmark', 'pincode', 'city', 'state', 'gstin', 'businessName']

type PinState = 'idle' | 'loading' | 'found' | 'found-nodelivery' | 'not_found' | 'unavailable'

/** Draft kept for this tab only (sessionStorage), so Back / "Try again" don't lose the form. */
function loadDraft(): { form: Form; wantsGst: boolean } {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY)
    if (raw) {
      const d = JSON.parse(raw) as { form?: Partial<Form>; wantsGst?: boolean }
      return { form: { ...EMPTY, ...d.form }, wantsGst: !!d.wantsGst }
    }
  } catch {
    /* storage blocked or bad JSON — start empty */
  }
  return { form: EMPTY, wantsGst: false }
}

const LockIcon = ({ stroke = '#2F6B2E', size = 16 }: { stroke?: string; size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
)

/** Guest checkout (Checkout.dc.html). */
export default function CheckoutPage() {
  const line = useCart((s) => s.items.find((i) => i.sku === PRODUCT_SKU))
  const openCart = useUi((s) => s.openCart)
  const [{ form: initialForm, wantsGst: initialGst }] = useState(loadDraft)
  const [form, setForm] = useState<Form>(initialForm)
  const [wantsGst, setWantsGst] = useState(initialGst)
  const [errors, setErrors] = useState<Partial<Record<CheckoutField, string>>>({})
  const [touched, setTouched] = useState<Partial<Record<CheckoutField, boolean>>>({})
  const [lookup, setLookup] = useState<{ pin: string; state: PinState }>({ pin: '', state: 'idle' })
  const [modal, setModal] = useState(false)
  const autoFilled = useRef<{ city: string; state: string } | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  // Persist the draft (this tab only).
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ form, wantsGst }))
    } catch {
      /* ignore */
    }
  }, [form, wantsGst])

  const qty = line?.qty ?? 0
  const totals = qty ? computeTotals(qty, SHIPPING) : null

  const validate = (next: Form, gst: boolean) => {
    const r = checkoutSchema.safeParse({ ...next, wantsGst: gst, qty: Math.max(qty, 1) })
    return r.success ? {} : fieldErrors(r.error)
  }

  const set = (field: CheckoutField, value: string) => {
    const next = { ...form, [field]: value }
    setForm(next)
    // Once a field has been visited, re-check it as the customer types.
    if (touched[field]) setErrors((e) => ({ ...e, [field]: validate(next, wantsGst)[field] }))
  }
  const blur = (field: CheckoutField) => {
    setTouched((t) => ({ ...t, [field]: true }))
    if (form[field] !== '' || touched[field]) setErrors((e) => ({ ...e, [field]: validate(form, wantsGst)[field] }))
  }

  // Pincode → city/state (server proxy; manual entry always possible). The status shown is
  // derived: no valid pincode → idle; not looked up yet → loading; otherwise the result.
  const validPin = /^[1-9]\d{5}$/.test(form.pincode)
  const pin: PinState = !validPin ? 'idle' : lookup.pin === form.pincode ? lookup.state : 'loading'
  useEffect(() => {
    if (!/^[1-9]\d{5}$/.test(form.pincode)) return
    const ctrl = new AbortController()
    let cancelled = false
    const timer = window.setTimeout(() => ctrl.abort(), 6000) // the server gives up at 4 s
    const setPin = (state: PinState) => setLookup({ pin: form.pincode, state })
    fetch(`/api/pincode/${form.pincode}`, { signal: ctrl.signal })
      .then((r) => r.json() as Promise<{ status: string; city?: string; state?: string; deliverable?: boolean }>)
      .then((r) => {
        if (cancelled) return
        if (r.status !== 'found' || !r.city || !r.state) {
          setPin(r.status === 'not_found' ? 'not_found' : 'unavailable')
          return
        }
        setPin(r.deliverable ? 'found' : 'found-nodelivery')
        setForm((f) => {
          // Only fill fields that are empty or still hold our previous suggestion.
          const prev = autoFilled.current
          const city = !f.city || f.city === prev?.city ? r.city! : f.city
          const state = !f.state || f.state === prev?.state ? r.state! : f.state
          autoFilled.current = { city: r.city!, state: r.state! }
          return { ...f, city, state }
        })
        setErrors((e) => ({ ...e, city: undefined, state: undefined }))
      })
      .catch(() => {
        if (!cancelled) setPin('unavailable') // timeout or network error → manual entry
      })
      .finally(() => clearTimeout(timer))
    return () => {
      cancelled = true
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [form.pincode])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const errs = validate(form, wantsGst)
    setErrors(errs)
    setTouched(Object.fromEntries(FIELD_ORDER.map((f) => [f, true])))
    const first = FIELD_ORDER.find((f) => errs[f])
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }
    // Step 3 connects this to /api/orders/create + Razorpay Checkout (test mode).
    setModal(true)
  }

  if (!line || !totals) return <EmptyCheckout />

  return (
    <div className="checkout min-h-svh text-ink">
      <title>Checkout · VedikCare</title>
      <meta name="robots" content="noindex" />
      <CheckoutHeader />

      <main className="mx-auto max-w-[1280px] px-[5%] pb-20 pt-11 max-sm:pt-7">
        <MobileSummaryBar qty={qty} />
        <button type="button" onClick={openCart} className="cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-body hover:text-ink">
          ← Back to cart
        </button>
        <h1 className="mt-2.5 font-display text-[clamp(34px,3.4vw,48px)] font-extrabold leading-[1.05]">Almost there.</h1>
        <p className="mt-2 text-base font-medium text-body">
          No account needed — we’ll send your order updates and GST invoice to your email{WHATSAPP_ENABLED ? ' and WhatsApp' : ''}.
        </p>

        <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-[30px] flex flex-col gap-8 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-col gap-[22px] lg:flex-[1_1_560px]">
            {/* 1 · Contact */}
            <section className="co-card" aria-labelledby="sec-contact">
              <h2 className="co-h" id="sec-contact">
                <span className="co-num">1</span>Contact
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="email" label="Email" error={errors.email} hint="Your GST invoice is emailed here.">
                  {(a) => (
                    <input
                      {...a}
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      className="co-inp"
                      value={form.email}
                      onChange={(e) => set('email', e.target.value)}
                      onBlur={() => blur('email')}
                    />
                  )}
                </Field>
                <Field id="mobile" label="Mobile number" error={errors.mobile} hint={WHATSAPP_ENABLED ? 'Order and delivery updates on WhatsApp.' : 'For delivery updates.'}>
                  {(a) => (
                    <div className="flex">
                      <span aria-hidden="true" className="flex h-[52px] items-center rounded-l-[14px] border-[1.5px] border-r-0 border-brown/28 bg-cream px-3.5 text-[15px] font-bold">
                        +91
                      </span>
                      <input
                        {...a}
                        name="mobile"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        placeholder="98765 43210"
                        className="co-inp rounded-l-none"
                        value={form.mobile}
                        onChange={(e) => set('mobile', normalizeMobile(e.target.value).slice(0, 10))}
                        onBlur={() => blur('mobile')}
                      />
                    </div>
                  )}
                </Field>
              </div>
            </section>

            {/* 2 · Delivery address */}
            <section className="co-card" aria-labelledby="sec-addr">
              <h2 className="co-h" id="sec-addr">
                <span className="co-num">2</span>Delivery address
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="name" label="Full name" error={errors.name} className="sm:col-span-2">
                  {(a) => <input {...a} name="name" autoComplete="name" className="co-inp" value={form.name} onChange={(e) => set('name', e.target.value)} onBlur={() => blur('name')} />}
                </Field>
                <Field id="line1" label="Flat / house no., building" error={errors.line1} className="sm:col-span-2">
                  {(a) => (
                    <input {...a} name="line1" autoComplete="address-line1" className="co-inp" value={form.line1} onChange={(e) => set('line1', e.target.value)} onBlur={() => blur('line1')} />
                  )}
                </Field>
                <Field id="line2" label="Area, street, sector" error={errors.line2} className="sm:col-span-2">
                  {(a) => (
                    <input {...a} name="line2" autoComplete="address-line2" className="co-inp" value={form.line2} onChange={(e) => set('line2', e.target.value)} onBlur={() => blur('line2')} />
                  )}
                </Field>
                <Field id="landmark" label="Landmark" optional error={errors.landmark}>
                  {(a) => (
                    <input {...a} name="landmark" autoComplete="address-line3" className="co-inp" value={form.landmark} onChange={(e) => set('landmark', e.target.value)} onBlur={() => blur('landmark')} />
                  )}
                </Field>
                <Field id="pincode" label="Pincode" error={errors.pincode} hint={<PinHint state={pin} />}>
                  {(a) => (
                    <input
                      {...a}
                      name="pincode"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="6 digits"
                      className="co-inp"
                      value={form.pincode}
                      onChange={(e) => set('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))}
                      onBlur={() => blur('pincode')}
                    />
                  )}
                </Field>
                <Field id="city" label="City" error={errors.city}>
                  {(a) => <input {...a} name="city" autoComplete="address-level2" className="co-inp" value={form.city} onChange={(e) => set('city', e.target.value)} onBlur={() => blur('city')} />}
                </Field>
                <Field id="state" label="State" error={errors.state}>
                  {(a) => (
                    <select {...a} name="state" autoComplete="address-level1" className="co-inp co-select" value={form.state} onChange={(e) => set('state', e.target.value)} onBlur={() => blur('state')}>
                      <option value="">Select state</option>
                      {STATE_NAMES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              </div>

              <label className="mt-5 flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={wantsGst}
                  onChange={(e) => {
                    setWantsGst(e.target.checked)
                    if (!e.target.checked) setErrors((er) => ({ ...er, gstin: undefined, businessName: undefined }))
                  }}
                  className="mt-0.5 size-5 accent-brown"
                />
                <span>
                  <span className="block text-sm font-bold">I need a GST invoice for my business</span>
                  <span className="co-hint mt-0.5 block">Add your GSTIN to claim input tax credit. Everyone gets a tax invoice by email.</span>
                </span>
              </label>
              {wantsGst && (
                <div className="co-rise mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field id="gstin" label="GSTIN" error={errors.gstin}>
                    {(a) => (
                      <input
                        {...a}
                        name="gstin"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="15-character GSTIN"
                        className="co-inp uppercase"
                        value={form.gstin}
                        onChange={(e) => set('gstin', e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15))}
                        onBlur={() => blur('gstin')}
                      />
                    )}
                  </Field>
                  <Field id="businessName" label="Registered business name" error={errors.businessName}>
                    {(a) => (
                      <input
                        {...a}
                        name="businessName"
                        autoComplete="organization"
                        className="co-inp"
                        value={form.businessName}
                        onChange={(e) => set('businessName', e.target.value)}
                        onBlur={() => blur('businessName')}
                      />
                    )}
                  </Field>
                </div>
              )}
            </section>

            {/* 3 · Payment */}
            <section className="co-card" aria-labelledby="sec-pay">
              <h2 className="co-h" id="sec-pay">
                <span className="co-num">3</span>Payment
              </h2>
              <label className="flex cursor-pointer items-center gap-3.5 rounded-[18px] border-2 border-brown bg-[#F8F1E6] px-5 py-[18px]">
                <input type="radio" name="pay" defaultChecked className="m-0 size-5 accent-brown" />
                <span className="flex-1">
                  <span className="block text-[15px] font-extrabold">Pay online</span>
                  <span className="co-hint mt-0.5 block">UPI · Debit &amp; credit cards · Netbanking · Wallets — secured by Razorpay</span>
                </span>
                <LockIcon stroke="#4A2416" size={22} />
              </label>
              <p className="co-hint mt-3">Cash on delivery isn’t available — all orders are prepaid.</p>
              <button
                type="submit"
                className="mt-[22px] h-[62px] w-full cursor-pointer rounded-full border-0 bg-brown text-lg font-extrabold text-[#FFF3DA] shadow-[0_14px_30px_rgba(74,36,22,.25)] transition-colors hover:bg-cocoa-deep"
              >
                Pay {formatPaise(totals.totalPaise)} securely
              </button>
              <p className="co-hint mt-3 text-center">
                By placing this order you agree to our{' '}
                <Link to={site.policies.terms} className="text-brown underline">
                  Terms
                </Link>{' '}
                and{' '}
                <Link to={site.policies.refund} className="text-brown underline">
                  Refund policy
                </Link>
                .
              </p>
            </section>
          </div>

          <OrderSummary qty={qty} />
        </form>
      </main>

      {modal && <PaymentPendingModal amount={formatPaise(totals.totalPaise)} onClose={() => setModal(false)} />}
    </div>
  )
}

/** Label + control + hint + error, wired with aria-describedby / aria-invalid. */
function Field({
  id,
  label,
  optional,
  hint,
  error,
  className = '',
  children,
}: {
  id: CheckoutField
  label: string
  optional?: boolean
  hint?: ReactNode
  error?: string
  className?: string
  children: (a: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode
}) {
  const base = useId()
  const inputId = `${base}-${id}`
  const hintId = hint ? `${inputId}-hint` : undefined
  const errId = error ? `${inputId}-err` : undefined
  return (
    <div className={className}>
      <label htmlFor={inputId} className="co-lbl">
        {label} {optional && <span className="font-medium text-muted">(optional)</span>}
      </label>
      {children({ id: inputId, 'aria-invalid': error ? true : undefined, 'aria-describedby': [errId, hintId].filter(Boolean).join(' ') || undefined })}
      {error && (
        <p id={errId} className="co-err">
          {error}
        </p>
      )}
      {hint && !error && (
        <div id={hintId} className="co-hint mt-1.5">
          {hint}
        </div>
      )}
    </div>
  )
}

function PinHint({ state }: { state: PinState }) {
  if (state === 'loading') return <span aria-live="polite">Looking up your pincode…</span>
  // "Delivery available" only once a real courier serviceability check exists (COURIER_SERVICEABILITY).
  if (state === 'found' && COURIER_SERVICEABILITY)
    return (
      <span aria-live="polite" className="font-bold text-veg">
        ✓ Delivery available — city and state filled in
      </span>
    )
  if (state === 'found' || state === 'found-nodelivery') return <span aria-live="polite">City and state filled in — please check them.</span>
  if (state === 'not_found') return <span aria-live="polite">We couldn’t find this pincode — please check it, or enter your city and state.</span>
  if (state === 'unavailable') return <span aria-live="polite">Couldn’t look up this pincode right now — please enter your city and state.</span>
  return null
}

function CheckoutHeader() {
  return (
    <header className="border-b border-gold/25 bg-[rgba(246,238,228,.9)]">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-5 px-[5%] py-[18px]">
        <Link to="/" aria-label={`${site.brand.name} home`} className="flex items-center no-underline">
          <Logo markClass="h-10" wordClass="h-[22px]" />
        </Link>
        <ol aria-label="Checkout progress" className="m-0 flex list-none items-center gap-3 p-0 text-[13px] font-bold max-sm:order-3 max-sm:w-full max-sm:justify-center">
          <li className="flex items-center gap-2 text-veg">
            <span aria-hidden="true" className="inline-flex size-6 items-center justify-center rounded-full bg-veg text-xs text-white">
              ✓
            </span>
            Cart
          </li>
          <li aria-hidden="true" className="h-0.5 w-10 bg-gold max-sm:w-6" />
          <li aria-current="step" className="flex items-center gap-2 text-ink">
            <span aria-hidden="true" className="inline-flex size-6 items-center justify-center rounded-full bg-brown text-xs text-[#FFF3DA]">
              2
            </span>
            Details
          </li>
          <li aria-hidden="true" className="h-0.5 w-10 bg-gold-text/30 max-sm:w-6" />
          <li className="flex items-center gap-2 text-muted">
            <span aria-hidden="true" className="inline-flex size-6 items-center justify-center rounded-full border-[1.5px] border-brown/40 text-xs">
              3
            </span>
            Payment
          </li>
        </ol>
        <span className="inline-flex items-center gap-2 text-[13px] font-bold text-veg">
          <LockIcon />
          Secure checkout
        </span>
      </div>
    </header>
  )
}

/** Product row + price breakdown (used by the summary card and the mobile summary bar). */
function SummaryBody({ qty }: { qty: number }) {
  const t = computeTotals(qty, SHIPPING)
  return (
    <>
      <div className="flex items-center gap-3.5 border-b border-gold-text/18 pb-[18px]">
        <div className="relative flex h-[86px] w-[74px] flex-none items-center justify-center rounded-[14px] bg-sand">
          <img src={assets.sachetFront} alt="" width={620} height={908} className="h-auto w-[52px] -rotate-6" />
          <span className="absolute -right-2 -top-2 size-6 rounded-full bg-brown text-center text-xs font-extrabold leading-6 text-[#FFF3DA]">
            <span className="sr-only">Quantity </span>
            {qty}
          </span>
        </div>
        <div className="flex-1">
          <div className="text-[14.5px] font-bold leading-[1.35]">{site.product.name} — Chocolate</div>
          <div className="co-hint mt-[3px]">Box of 28 sachets × 36 g</div>
        </div>
        <div className="text-right">
          <div className="text-[15px] font-extrabold">{formatPaise(t.subtotalPaise)}</div>
          <s className="text-xs font-semibold text-[#7D6450] decoration-[#A3392B]">
            <span className="sr-only">MRP </span>
            {formatPaise(t.mrpPaise, 'never')}
          </s>
        </div>
      </div>
      <dl className="m-0 mt-[18px] grid grid-cols-[1fr_auto] gap-x-3 gap-y-2.5 text-sm font-medium text-body">
        <dt>MRP total</dt>
        <dd className="m-0 text-right">{formatPaise(t.mrpPaise, 'never')}</dd>
        <dt>Discount ({DISCOUNT_PERCENT}%)</dt>
        <dd className="m-0 text-right font-bold text-veg">− {formatPaise(t.discountPaise)}</dd>
        <dt>Shipping</dt>
        <dd className="m-0 text-right text-muted">{shippingLabel(SHIPPING)}</dd>
        <dt className="border-t border-gold-text/20 pt-3 text-lg font-extrabold text-ink">To pay</dt>
        <dd className="m-0 border-t border-gold-text/20 pt-3 text-right text-[22px] font-extrabold text-ink">{formatPaise(t.totalPaise)}</dd>
      </dl>
      <p className="co-hint mt-0.5 text-right">Inclusive of all taxes</p>
      <div className="mt-4 rounded-[14px] bg-[rgba(47,107,46,.08)] px-3.5 py-3 text-[13px] font-bold text-veg">
        You’re saving {formatPaise(t.discountPaise)} with {DISCOUNT_PERCENT}% off
      </div>
    </>
  )
}

/** < 1024px: collapsible "Order summary · ₹X" bar at the top of the checkout. */
function MobileSummaryBar({ qty }: { qty: number }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const t = computeTotals(qty, SHIPPING)
  return (
    <div className="co-card mb-6 !p-0 lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[24px] border-0 bg-transparent px-5 py-4 text-left"
      >
        <span className="text-[15px] font-bold text-ink">
          Order summary <span className="text-muted">·</span> {formatPaise(t.totalPaise)}
        </span>
        <span className="flex items-center gap-1.5 text-[13px] font-bold text-brown">
          {open ? 'Hide' : 'Show'}
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
      </button>
      <div id={panelId} hidden={!open} className="border-t border-gold-text/18 px-5 pb-5 pt-[18px]">
        <SummaryBody qty={qty} />
      </div>
    </div>
  )
}

function OrderSummary({ qty }: { qty: number }) {
  return (
    <aside aria-label="Order summary" className="lg:sticky lg:top-6 lg:max-w-[440px] lg:flex-[1_1_360px]">
      <div className="co-card !p-[26px]">
        <h2 className="mb-[18px] font-display text-[22px] font-extrabold">Order summary</h2>
        <SummaryBody qty={qty} />
      </div>
      <ul className="m-0 mt-4 grid list-none gap-2.5 px-1.5 py-0 text-[13px] font-semibold text-body">
        <li className="flex items-center gap-2.5">
          <LockIcon stroke="#7A5812" size={18} />
          Payments secured by Razorpay
        </li>
        <li className="flex items-center gap-2.5">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7A5812" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18v12H3zM3 7l9 7 9-7" />
          </svg>
          GST invoice emailed after payment
        </li>
        <li className="flex items-center gap-2.5">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7A5812" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM8.5 12l2.5 2.5L16 9.5" />
          </svg>
          FSSAI licensed · 100% vegetarian
        </li>
      </ul>
    </aside>
  )
}

/** Shown on a valid submit until step 3 wires Razorpay Checkout (test mode). */
function PaymentPendingModal({ amount, onClose }: { amount: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="co-fade fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(43,20,11,.55)] p-5">
      <div role="dialog" aria-modal="true" aria-labelledby="rzp-title" className="co-rise w-[min(440px,100%)] rounded-[20px] bg-white p-7 shadow-[0_30px_80px_rgba(0,0,0,.35)]">
        <p className="m-0 text-[11px] font-extrabold tracking-[.2em] text-gold-text">TEST BUILD</p>
        <h2 id="rzp-title" className="mt-2 text-[22px] font-extrabold text-[#1F1F1F]">
          Razorpay Checkout opens here
        </h2>
        <p className="mt-2.5 text-sm font-medium leading-[1.6] text-[#444]">
          Your details are valid. The secure Razorpay payment window for {amount} is connected in the next build step (test mode only).
        </p>
        <button ref={closeRef} type="button" onClick={onClose} className="mt-5 w-full cursor-pointer rounded-xl border-0 bg-transparent p-2.5 text-sm font-semibold text-[#555] hover:bg-black/5">
          Close
        </button>
      </div>
    </div>
  )
}

function EmptyCheckout() {
  return (
    <div className="checkout min-h-svh text-ink">
      <title>Checkout · VedikCare</title>
      <meta name="robots" content="noindex" />
      <CheckoutHeader />
      <main className="mx-auto flex max-w-[640px] flex-col items-center px-[5%] py-20 text-center">
        <img src={assets.sachetTornBody} alt="" width={620} height={908} className="h-auto w-[110px] -rotate-8 opacity-85" />
        <h1 className="mt-6 font-display text-[clamp(30px,3vw,40px)] font-extrabold">Your cart is empty</h1>
        <p className="mt-2 text-base font-medium text-body">Add a box of 28 sachets to check out.</p>
        <Link to="/#shop" className="mt-6 rounded-full bg-brown px-7 py-4 text-[15px] font-extrabold text-[#FFF3DA] no-underline hover:bg-cocoa-deep">
          Go to the shop
        </Link>
      </main>
    </div>
  )
}
