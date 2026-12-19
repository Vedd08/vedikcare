import { useCallback, useEffect, useId, useMemo, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { assets, COD_FEE_PAISE, DISCOUNT_PERCENT, formatPaise, site } from '../content/site'
import { AnimatedAmount } from '../components/checkout/motion'
import { useGlide } from '../components/checkout/useGlide'
import { LoginForm } from '../components/account/LoginForm'
import { Logo } from '../components/ui/Logo'
import { COD_ENABLED, COURIER_SERVICEABILITY, GUJARAT_ONLY, INVOICE_NAME, WHATSAPP_ENABLED } from '../lib/features'
import { whatsappHref, whatsappRequestHref } from '../lib/contact'
import { trackPurchase } from '../lib/metaPixel'
import { loadRazorpay, openRazorpay, type CreatedOrder, type RazorpaySuccess } from '../lib/razorpay'
import { deliveryLabel, etaText, LIVE_SHIPPING, PINCODE_KEY, useShippingQuote, type QuoteState } from '../lib/shipping'
import { checkoutSchema, deliversTo, fieldErrors, GUJARAT, GUJARAT_ONLY_TEXT, normalizeMobile, type CheckoutField } from '../shared/checkout'
import { computeTotals, FREE_DELIVERY, type PaymentMethod, type Shipping } from '../shared/pricing'
import { COUPON_PREFILL_KEY } from '../shared/promos'
import { STATE_NAMES } from '../shared/states'
import { PRODUCT_SKU, useCart } from '../store/cart'
import { useAccount } from '../store/account'
import { useUi } from '../store/ui'
import './checkout.css'

type Form = Record<CheckoutField, string>
const EMPTY: Form = { email: '', mobile: '', name: '', line1: '', line2: '', landmark: '', pincode: '', city: '', state: '', gstin: '', businessName: '' }
const DRAFT_KEY = 'vc-checkout-draft'
const FIELD_ORDER: CheckoutField[] = ['email', 'mobile', 'name', 'line1', 'line2', 'landmark', 'pincode', 'city', 'state', 'gstin', 'businessName']

type PinState = 'idle' | 'loading' | 'found' | 'found-nodelivery' | 'not_found' | 'unavailable'

/** idle → busy (creating the order / Razorpay window open / verifying) → the order page. */
type PayState = { phase: 'idle' } | { phase: 'busy'; label: string; overlay: boolean }

/** A coupon the server accepted for this quantity (it is checked again when the order is created). */
type Applied = { code: string; discountPaise: number; summary: string }

/**
 * Delivery as the summary shows it: the amount counted in the total (always free), its label, the
 * delivery estimate, and the payment method (cash on delivery adds the COD charge).
 */
type Ship = { shipping: Shipping; label: string; eta: string | null; method: PaymentMethod; /** outside Gujarat: a WhatsApp request, nothing to pay */ request: boolean }

/** fetch + JSON; a non-2xx response throws its { error } message (and carries field errors). */
async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error('You seem to be offline. Check your connection and try again.')
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; fields?: Partial<Record<CheckoutField, string>> }
  if (!res.ok)
    throw Object.assign(new Error(data.error ?? 'Something went wrong. Please try again.'), {
      fields: data.fields,
      coupon: (data as { coupon?: string }).coupon,
      // 400: no courier collects cash on delivery at this pincode.
      codUnavailable: (data as { codUnavailable?: boolean }).codUnavailable === true,
      // 401: the sign-in ended (60 days, or signed out in another tab).
      signIn: (data as { signIn?: boolean }).signIn === true,
    })
  return data
}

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
  // A pincode checked on the Shop section ("Check delivery") starts the form.
  let pincode = ''
  try {
    pincode = sessionStorage.getItem(PINCODE_KEY) ?? ''
  } catch {
    /* storage blocked */
  }
  return { form: { ...EMPTY, pincode: /^[1-9]\d{5}$/.test(pincode) ? pincode : '' }, wantsGst: false }
}

const LockIcon = ({ stroke = '#2F6B2E', size = 16 }: { stroke?: string; size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
)

/**
 * Pay online / Cash on delivery. A highlight glides to the chosen option, its radio dot pops in
 * and its icon gives a little bounce (all off with reduced motion: checkout.css).
 */
function PayMethods({ method, onChange, codHere, disabled }: { method: PaymentMethod; onChange: (m: PaymentMethod) => void; codHere: boolean; disabled: boolean }) {
  const { ref, box } = useGlide<HTMLDivElement>(method)
  const codFee = formatPaise(COD_FEE_PAISE, 'never')
  return (
    <div ref={ref} role="radiogroup" aria-label="Payment method" className="relative grid gap-3">
      {box && <span aria-hidden="true" className="co-glide" style={{ transform: `translateY(${box.y}px)`, height: box.h }} />}
      <label data-glide="online" data-on={method === 'online'} className="co-pay-opt flex cursor-pointer items-center gap-3.5 rounded-[18px] px-5 py-[18px]">
        <input type="radio" name="pay" value="online" checked={method === 'online'} onChange={() => onChange('online')} disabled={disabled} className="co-radio" />
        <span className="flex-1">
          <span className="block text-[15px] font-extrabold">
            Pay online <span className="font-bold text-veg">· Free delivery</span>
          </span>
          <span className="co-hint mt-0.5 block">UPI · Debit &amp; credit cards · Netbanking · Wallets — secured by Razorpay</span>
        </span>
        <span className="co-pay-ico inline-flex">
          <LockIcon stroke="#4A2416" size={22} />
        </span>
      </label>
      {COD_ENABLED && (
        <label
          data-glide="cod"
          data-on={method === 'cod'}
          className={`co-pay-opt flex items-center gap-3.5 rounded-[18px] px-5 py-[18px] ${codHere ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
        >
          <input type="radio" name="pay" value="cod" checked={method === 'cod'} onChange={() => onChange('cod')} disabled={!codHere || disabled} className="co-radio" />
          <span className="flex-1">
            <span className="block text-[15px] font-extrabold">
              Cash on delivery <span className="font-bold text-body">+ {codFee}</span>
            </span>
            <span className="co-hint mt-0.5 block">
              {codHere ? `Pay the courier in cash when your order arrives · ${codFee} COD charge per order` : 'Not available for this pincode — please pay online'}
            </span>
          </span>
          <span className="co-pay-ico inline-flex">
            <CashIcon />
          </span>
        </label>
      )}
    </div>
  )
}

const CashIcon = () => (
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4A2416" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M6 9.5v5M18 9.5v5" />
  </svg>
)

/** Checkout (Checkout.dc.html), for a signed-in customer: the order goes to the email they signed in with. */
export default function CheckoutPage() {
  const line = useCart((s) => s.items.find((i) => i.sku === PRODUCT_SKU))
  const clearCart = useCart((s) => s.clear)
  const navigate = useNavigate()
  const openCart = useUi((s) => s.openCart)
  const [{ form: initialForm }] = useState(loadDraft)
  const [typed, setForm] = useState<Form>(initialForm)
  // Signed in: the order uses that email, so it shows up under "Your orders" on /track.
  const account = useAccount((s) => s.email)
  const signOut = useAccount((s) => s.signOut)
  const form = useMemo(() => (account ? { ...typed, email: account } : typed), [typed, account])
  useEffect(() => void useAccount.getState().load(), [])
  // The "GST invoice for my business" option is off the checkout: every order is a B2C
  // invoice (no GSTIN). The schema and server still support it if it comes back.
  const wantsGst = false
  const [errors, setErrors] = useState<Partial<Record<CheckoutField, string>>>({})
  const [touched, setTouched] = useState<Partial<Record<CheckoutField, boolean>>>({})
  const [lookup, setLookup] = useState<{ pin: string; state: PinState }>({ pin: '', state: 'idle' })
  const [pay, setPay] = useState<PayState>({ phase: 'idle' })
  const [payError, setPayError] = useState<string | null>(null)
  const [coupon, setCoupon] = useState<Applied | null>(null)
  const [couponNotice, setCouponNotice] = useState<string | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('online')
  // The order created for exactly these details: "Pay" again after a cancel reuses it
  // (Razorpay allows several attempts on one order) instead of creating a duplicate.
  const created = useRef<{ key: string; order: CreatedOrder } | null>(null)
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
  // Live shipping: Shadowfax's check for this pincode + quantity (bump quoteRefresh to ask again).
  // It decides where we deliver, the delivery date and COD; delivery itself is free.
  const [quoteRefresh, setQuoteRefresh] = useState(0)
  const quote = useShippingQuote(form.pincode, qty, quoteRefresh)
  const shipping: Shipping = FREE_DELIVERY
  // A complete pincode or a chosen state that the site can't sell to yet: the details go to the seller
  // as a WhatsApp message instead. No order is created and nothing is paid.
  const outsideGujarat =
    whatsappHref !== undefined &&
    (/^[1-9]\d{5}$/.test(form.pincode) ? !deliversTo(GUJARAT_ONLY, form.pincode, form.state || undefined) : GUJARAT_ONLY && form.state !== '' && form.state !== GUJARAT)
  // Cash on delivery: switched on, and (with live shipping) a courier to this pincode collects cash.
  const codHere = COD_ENABLED && !(LIVE_SHIPPING && quote.status === 'ok' && !quote.cod)
  const payMethod: PaymentMethod = method === 'cod' && codHere && !outsideGujarat ? 'cod' : 'online'
  const ship: Ship = { shipping, label: outsideGujarat ? 'We’ll confirm' : deliveryLabel(quote), eta: etaText(quote), method: payMethod, request: outsideGujarat }
  const totals = qty ? computeTotals(qty, shipping, coupon?.discountPaise ?? 0, payMethod) : null

  const validate = (next: Form, gst: boolean) => {
    const r = checkoutSchema.safeParse({ ...next, wantsGst: gst, qty: Math.max(qty, 1) })
    const errs: Partial<Record<CheckoutField, string>> = r.success ? {} : fieldErrors(r.error)
    // No GSTIN: delivery within Gujarat only (the server checks the pincode too).
    if (GUJARAT_ONLY && !whatsappHref && next.state && next.state !== GUJARAT && !errs.state) errs.state = GUJARAT_ONLY_TEXT
    return errs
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

  const focusFirstError = (errs: Partial<Record<CheckoutField, string>>) => {
    const first = FIELD_ORDER.find((f) => errs[f])
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
    return !!first
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (pay.phase !== 'idle') return
    const errs = validate(form, wantsGst)
    setErrors(errs)
    setTouched(Object.fromEntries(FIELD_ORDER.map((f) => [f, true])))
    if (focusFirstError(errs)) return
    if (outsideGujarat) {
      // Same tab: in-app browsers (Instagram, Facebook) often block new ones. Cart and details are kept.
      const href = whatsappRequestHref({ ...form, mobile: normalizeMobile(form.mobile), qty, coupon: coupon?.code })
      if (href) location.assign(href)
      return
    }
    // Live shipping: never take an order before the courier confirms this pincode.
    if (LIVE_SHIPPING && quote.status !== 'ok') {
      setPayError(
        quote.status === 'loading'
          ? 'Still checking delivery to this pincode — one moment, then press Pay again.'
          : quote.status === 'not_serviceable'
            ? GUJARAT_ONLY
              ? `Sorry, we can’t deliver to this pincode. ${GUJARAT_ONLY_TEXT}`
              : 'Sorry, we can’t deliver to this pincode yet. Please check it or use another address.'
            : 'We couldn’t check delivery to this pincode. Check the pincode and try again.',
      )
      if (quote.status === 'unavailable') setQuoteRefresh((n) => n + 1)
      formRef.current?.querySelector<HTMLElement>('[name="pincode"]')?.focus()
      return
    }
    void (payMethod === 'cod' ? placeCodOrder() : startPayment())
  }

  const orderInput = () => ({
    ...form,
    wantsGst,
    qty,
    couponCode: coupon?.code ?? '',
    paymentMethod: payMethod,
  })

  /** /api/orders/create refused: show why, and fix up whatever changed (coupon, COD). */
  const createFailed = (err: unknown) => {
    setPay({ phase: 'idle' })
    if ((err as { signIn?: boolean }).signIn) {
      useAccount.setState({ email: null }) // shows the sign-in form; what they typed is kept
      return
    }
    const fields = (err as { fields?: Partial<Record<CheckoutField, string>> }).fields
    const couponError = (err as { coupon?: string }).coupon
    // No courier collects cash at this pincode: switch back to paying online.
    if ((err as { codUnavailable?: boolean }).codUnavailable) setMethod('online')
    if (couponError) {
      // The coupon stopped applying (expired, used up…): drop it so the customer sees the new total.
      setCoupon(null)
      setCouponNotice(couponError)
    }
    if (fields) {
      setErrors(fields)
      focusFirstError(fields)
    }
    setPayError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
  }

  /** Leave checkout for the order page (the confirmation), then empty the cart. */
  const done = (token: string, orderNo: string, totalPaise: number) => {
    trackPurchase(orderNo, qty, totalPaise) // before navigate(): the order page's address must not reach Meta
    created.current = null
    try {
      sessionStorage.removeItem(DRAFT_KEY)
      sessionStorage.removeItem(COUPON_PREFILL_KEY)
    } catch {
      /* ignore */
    }
    navigate(`/order/${token}`, { replace: true })
    clearCart()
  }

  // Cash on delivery: the server confirms the order at once (no payment window).
  const placeCodOrder = async () => {
    setPayError(null)
    setPay({ phase: 'busy', label: 'Placing your order…', overlay: true })
    try {
      const { token, orderNo } = await postJson<{ cod: true; orderNo: string; token: string }>('/api/orders/create', orderInput())
      done(token, orderNo, totals!.totalPaise)
    } catch (err) {
      createFailed(err)
    }
  }

  // 1. create the order on the server (amount computed there) → 2. open Razorpay Checkout
  // → 3. send the signed result to /api/orders/verify.
  const startPayment = async () => {
    setPayError(null)
    setPay({ phase: 'busy', label: 'Starting secure payment…', overlay: true })
    const input = orderInput()
    const key = JSON.stringify(input)
    let order: CreatedOrder
    try {
      ;[order] = await Promise.all([
        created.current?.key === key ? created.current.order : postJson<CreatedOrder>('/api/orders/create', input),
        loadRazorpay().catch(() => {
          throw new Error('The secure payment window couldn’t load. Check your connection (or turn off an ad blocker) and try again.')
        }),
      ])
    } catch (err) {
      createFailed(err)
      return
    }
    created.current = { key, order }

    let failure: string | null = null
    setPay({ phase: 'busy', label: 'Complete the payment in the Razorpay window…', overlay: false })
    openRazorpay(
      {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.razorpayOrderId,
        name: site.brand.name,
        description: `Order ${order.orderNo}`,
        image: `${window.location.origin}${assets.logoMark}`,
        prefill: { name: input.name.trim(), email: input.email.trim(), contact: `+91${normalizeMobile(input.mobile)}` },
        notes: { order_no: order.orderNo },
        theme: { color: '#4A2416' },
        retry: { enabled: true },
        handler: (res) => void verifyPayment(res, order.amount),
        modal: {
          confirm_close: true,
          ondismiss: () => {
            setPay({ phase: 'idle' })
            setPayError(failure ? `Payment failed: ${failure} You can try again.` : 'Payment cancelled — you haven’t been charged. You can try again.')
          },
        },
      },
      // The window stays open so the customer can retry; remember why for when they close it.
      (res) => {
        failure = res.error.description ?? 'the payment was declined.'
        if (!/[.!?]$/.test(failure)) failure += '.'
      },
    )
  }

  const verifyPayment = async (res: RazorpaySuccess, amountPaise: number) => {
    setPay({ phase: 'busy', label: 'Confirming your payment…', overlay: true })
    try {
      const { token, orderNo } = await postJson<{ status: 'paid'; orderNo: string; token: string }>('/api/orders/verify', res)
      done(token, orderNo, amountPaise)
    } catch (err) {
      setPay({ phase: 'idle' })
      setPayError(`${err instanceof Error ? err.message : 'We couldn’t confirm your payment.'} Payment ID: ${res.razorpay_payment_id}`)
    }
  }

  if (!line || !totals) return <EmptyCheckout />
  if (!account) return <CheckoutLogin loading={account === undefined} />

  return (
    <div className="checkout min-h-svh text-ink">
      <title>Checkout · VedikCare</title>
      <meta name="robots" content="noindex" />
      <CheckoutHeader />

      <main className="mx-auto max-w-[1280px] px-[5%] pb-20 pt-11 max-sm:pt-7">
        <MobileSummaryBar qty={qty} coupon={coupon} ship={ship} />
        <button type="button" onClick={openCart} className="cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-body hover:text-ink">
          ← Back to cart
        </button>
        <h1 className="mt-2.5 font-display text-[clamp(34px,3.4vw,48px)] font-extrabold leading-[1.05]">Almost there.</h1>
        <p className="mt-2 text-base font-medium text-body">
          We’ll send your order updates and {INVOICE_NAME} to your email{WHATSAPP_ENABLED ? ' and WhatsApp' : ''}.
        </p>

        <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-[30px] flex flex-col gap-8 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-col gap-[22px] lg:flex-[1_1_560px]">
            {/* 1 · Contact */}
            <section className="co-card" aria-labelledby="sec-contact">
              <h2 className="co-h" id="sec-contact">
                <span className="co-num">1</span>Contact
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="email" label="Email" error={errors.email} hint={
                    <>
                      Your {INVOICE_NAME} is emailed here. Not you?{' '}
                      <button type="button" disabled={pay.phase !== 'idle'} onClick={() => void signOut().catch(() => {})} className="cursor-pointer border-0 bg-transparent p-0 font-bold text-brown underline">
                        Sign out
                      </button>
                    </>
                  }
                >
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
                      readOnly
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
                <Field id="pincode" label="Pincode" error={errors.pincode} hint={<PinHint outside={outsideGujarat} state={pin} quote={quote} onRetry={() => setQuoteRefresh((n) => n + 1)} />}>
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
                <Field id="state" label="State" error={errors.state} hint={GUJARAT_ONLY && !outsideGujarat ? GUJARAT_ONLY_TEXT : undefined}>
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
            </section>

            {/* 3 · Payment, or the WhatsApp request outside Gujarat */}
            {outsideGujarat ? (
              <WhatsAppRequest />
            ) : (
            <section className="co-card" aria-labelledby="sec-pay">
              <h2 className="co-h" id="sec-pay">
                <span className="co-num">3</span>Payment
              </h2>
              <PayMethods method={payMethod} onChange={setMethod} codHere={codHere} disabled={pay.phase !== 'idle'} />
              {!COD_ENABLED && <p className="co-hint mt-3">Cash on delivery isn’t available — all orders are prepaid.</p>}
              <CouponBox
                qty={qty}
                email={form.email}
                mobile={form.mobile}
                applied={coupon}
                notice={couponNotice}
                disabled={pay.phase !== 'idle'}
                onChange={(c, notice) => {
                  setCoupon(c)
                  setCouponNotice(notice)
                }}
              />
              {payError && (
                <p role="alert" className="mt-[18px] rounded-[14px] border border-[#E2B4A8] bg-[#FBEDEA] px-4 py-3 text-sm font-semibold leading-[1.5] text-[#8A2A16]">
                  {payError}
                </p>
              )}
              <button
                type="submit"
                disabled={pay.phase !== 'idle'}
                aria-busy={pay.phase === 'busy'}
                className="mt-[22px] h-[62px] w-full cursor-pointer rounded-full border-0 bg-brown text-lg font-extrabold text-[#FFF3DA] shadow-[0_14px_30px_rgba(74,36,22,.25)] transition-colors hover:bg-cocoa-deep disabled:cursor-wait disabled:opacity-70"
              >
                {pay.phase === 'busy' ? (
                  'Processing…'
                ) : (
                  <>
                    <span key={`a-${payMethod}`} className="co-swap">
                      {payMethod === 'cod' ? 'Place order · pay' : 'Pay'}
                    </span>{' '}
                    <AnimatedAmount paise={totals.totalPaise} />{' '}
                    <span key={`b-${payMethod}`} className="co-swap">
                      {payMethod === 'cod' ? 'on delivery' : 'securely'}
                    </span>
                  </>
                )}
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
                , and confirm you’re 18 or older. We use your details only to process and deliver this order — see our{' '}
                <Link to={site.policies.privacy} className="text-brown underline">
                  Privacy notice
                </Link>
                .
              </p>
            </section>
            )}
          </div>

          <OrderSummary qty={qty} coupon={coupon} ship={ship} />
        </form>
      </main>

      {pay.phase === 'busy' && pay.overlay && <PaymentBusy label={pay.label} />}
    </div>
  )
}

/** Checkout opened without signing in (a saved cart, a shared link): sign in first, the cart is kept. */
function CheckoutLogin({ loading }: { loading: boolean }) {
  return (
    <div className="checkout min-h-svh text-ink">
      <title>Checkout · VedikCare</title>
      <meta name="robots" content="noindex" />
      <CheckoutHeader />
      <main className="mx-auto max-w-[480px] px-[5%] pb-20 pt-11 max-sm:pt-7">
        {loading ? (
          <p role="status" className="text-center font-semibold text-muted">
            One moment…
          </p>
        ) : (
          <>
            <h1 className="mb-6 text-center font-display text-[clamp(30px,3.4vw,42px)] font-extrabold leading-[1.05]">Sign in to order</h1>
            <div className="co-card">
              <LoginForm />
            </div>
          </>
        )}
      </main>
    </div>
  )
}

/** Section 3 outside Gujarat: the form's submit button opens WhatsApp instead of taking payment. */
function WhatsAppRequest() {
  return (
    <section className="co-card" aria-labelledby="sec-request">
      <h2 className="co-h" id="sec-request">
        <span className="co-num">3</span>Send your request
      </h2>
      <p className="mt-3 text-sm font-medium leading-[1.6] text-body">
        We don’t take online orders outside Gujarat yet. Send us your request on WhatsApp and we’ll reply about delivery to your address. <strong className="text-ink">You pay nothing now.</strong>
      </p>
      <button
        type="submit"
        className="mt-[22px] min-h-[62px] w-full cursor-pointer rounded-full border-0 bg-brown px-5 text-lg font-extrabold text-[#FFF3DA] shadow-[0_14px_30px_rgba(74,36,22,.25)] transition-colors hover:bg-cocoa-deep"
      >
        Send request on WhatsApp
      </button>
      <p className="co-hint mt-3 text-center">
        WhatsApp opens with your name, contact details, address and quantity typed in. We get them only when you press Send there. See our{' '}
        <Link to={site.policies.privacy} className="text-brown underline">
          Privacy notice
        </Link>
        .
      </p>
    </section>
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

function PinHint({ outside, state, quote, onRetry }: { outside: boolean; state: PinState; quote: QuoteState; onRetry: () => void }) {
  if (outside) return <span aria-live="polite">Outside Gujarat: fill in your details and send us your order request on WhatsApp.</span>
  if (LIVE_SHIPPING && quote.status !== 'idle') return <QuoteHint quote={quote} onRetry={onRetry} cityFilled={state === 'found' || state === 'found-nodelivery'} />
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

/** Live shipping: the courier check for the pincode, under the pincode field. */
function QuoteHint({ quote, onRetry, cityFilled }: { quote: QuoteState; onRetry: () => void; cityFilled: boolean }) {
  if (quote.status === 'loading') return <span aria-live="polite">Checking delivery to this pincode…</span>
  if (quote.status === 'ok') {
    const eta = etaText(quote)
    return (
      <span aria-live="polite" className="font-bold text-veg">
        ✓ We deliver here{eta ? ` · ${eta}` : ''}
        {cityFilled && <span className="block font-medium text-muted">City and state filled in — please check them.</span>}
      </span>
    )
  }
  if (quote.status === 'not_serviceable')
    return (
      <span aria-live="polite" className="font-bold text-[#A3392B]">
        {GUJARAT_ONLY ? `Sorry, we can’t deliver to this pincode. ${GUJARAT_ONLY_TEXT}` : 'Sorry, we can’t deliver to this pincode yet.'}
      </span>
    )
  return (
    <span aria-live="polite">
      Couldn’t check delivery right now.{' '}
      <button type="button" onClick={onRetry} className="cursor-pointer border-0 bg-transparent p-0 font-bold text-brown underline">
        Try again
      </button>
    </span>
  )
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
function SummaryBody({ qty, coupon, ship }: { qty: number; coupon: Applied | null; ship: Ship }) {
  const t = computeTotals(qty, ship.shipping, coupon?.discountPaise ?? 0, ship.method)
  const cod = ship.method === 'cod'
  const eta = ship.eta && <span className="block text-xs font-semibold text-veg">{ship.eta}</span>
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
      <dl className="m-0 mt-[18px] text-sm font-medium text-body">
        <Row label="MRP total" value={formatPaise(t.mrpPaise, 'never')} />
        <Row label={`Discount (${DISCOUNT_PERCENT}%)`} value={`− ${formatPaise(t.discountPaise)}`} valueClass="font-bold text-veg" />
        {coupon && (
          <Row
            label={
              <>
                Coupon <strong className="tracking-[.06em] text-ink">{coupon.code}</strong>
              </>
            }
            value={`− ${formatPaise(coupon.discountPaise)}`}
            valueClass="font-bold text-veg"
          />
        )}
        {/* Cash on delivery: the "Delivery · Free" row folds away and the COD charge opens up. */}
        <Row open={!cod || ship.label !== 'Free'} label={<>Delivery{!cod && eta}</>} value={ship.label} valueClass={`font-bold ${ship.label === 'Free' ? 'text-veg' : 'text-[#A3392B]'}`} />
        {COD_ENABLED && <Row open={cod} label={<>Cash on delivery charge{cod && eta}</>} value={formatPaise(COD_FEE_PAISE)} />}
        <div className="co-row co-total">
          <dt className="text-lg font-extrabold text-ink">
            <span className="co-in">
              <span key={ship.method} className="co-swap">
                {cod ? 'To pay on delivery' : ship.request ? 'Order value' : 'To pay'}
              </span>
            </span>
          </dt>
          <dd className="text-right text-[22px] font-extrabold text-ink">
            <span className="co-in">
              <AnimatedAmount paise={t.totalPaise} />
            </span>
          </dd>
        </div>
      </dl>
      <p className="co-hint mt-0.5 text-right">Inclusive of all taxes</p>
      <div className="mt-4 rounded-[14px] bg-[rgba(47,107,46,.08)] px-3.5 py-3 text-[13px] font-bold text-veg">
        {coupon
          ? `You’re saving ${formatPaise(t.discountPaise + coupon.discountPaise)} with ${DISCOUNT_PERCENT}% off + ${coupon.code}`
          : `You’re saving ${formatPaise(t.discountPaise)} with ${DISCOUNT_PERCENT}% off`}
      </div>
    </>
  )
}

/** One summary line; `open={false}` folds it away (checkout.css .co-row) and hides it from assistive tech. */
function Row({ label, value, valueClass = '', open = true }: { label: ReactNode; value: ReactNode; valueClass?: string; open?: boolean }) {
  return (
    <div className="co-row" data-open={open} inert={!open}>
      <dt>
        <span className="co-in">{label}</span>
      </dt>
      <dd className={`text-right ${valueClass}`}>
        <span className="co-in">{value}</span>
      </dd>
    </div>
  )
}

/** < 1024px: collapsible "Order summary · ₹X" bar at the top of the checkout. */
function MobileSummaryBar({ qty, coupon, ship }: { qty: number; coupon: Applied | null; ship: Ship }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const t = computeTotals(qty, ship.shipping, coupon?.discountPaise ?? 0, ship.method)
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
          Order summary <span className="text-muted">·</span> <AnimatedAmount paise={t.totalPaise} />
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
        <SummaryBody qty={qty} coupon={coupon} ship={ship} />
      </div>
    </div>
  )
}

function OrderSummary({ qty, coupon, ship }: { qty: number; coupon: Applied | null; ship: Ship }) {
  return (
    <aside aria-label="Order summary" className="lg:sticky lg:top-6 lg:max-w-[440px] lg:flex-[1_1_360px]">
      <div className="co-card !p-[26px]">
        <h2 className="mb-[18px] font-display text-[22px] font-extrabold">Order summary</h2>
        <SummaryBody qty={qty} coupon={coupon} ship={ship} />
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
          {INVOICE_NAME[0].toUpperCase() + INVOICE_NAME.slice(1)} emailed with your order confirmation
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

/** Blocks the page while the order is created and while the payment is confirmed. */
function PaymentBusy({ label }: { label: string }) {
  return (
    <div className="co-fade fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(43,20,11,.55)] p-5">
      <div role="alertdialog" aria-modal="true" aria-live="polite" aria-labelledby="pay-busy" className="co-rise flex w-[min(400px,100%)] items-center gap-4 rounded-[20px] bg-white p-6 shadow-[0_30px_80px_rgba(0,0,0,.35)]">
        <LockIcon stroke="#4A2416" size={26} />
        <p id="pay-busy" className="m-0 text-[15px] font-bold text-[#1F1F1F]">
          {label}
          <span className="mt-1 block text-[13px] font-medium text-[#555]">Please don’t close or refresh this page.</span>
        </p>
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

/**
 * "Have a coupon?" — checks the code on the server (/api/coupons/validate) and shows the
 * discount. A code picked from an offer card on the homepage is filled in and applied.
 */
function CouponBox({
  qty,
  email,
  mobile,
  applied,
  notice,
  disabled,
  onChange,
}: {
  qty: number
  email: string
  mobile: string
  applied: Applied | null
  notice: string | null
  disabled: boolean
  onChange: (c: Applied | null, notice: string | null) => void
}) {
  const [prefill] = useState(() => {
    try {
      return sessionStorage.getItem(COUPON_PREFILL_KEY) ?? ''
    } catch {
      return ''
    }
  })
  const [open, setOpen] = useState(!!prefill)
  const [code, setCode] = useState(prefill)
  const [busy, setBusy] = useState(false)
  const id = useId()

  const apply = useCallback(
    async (raw: string) => {
      const value = raw.trim()
      if (!value) {
        onChange(null, 'Enter a coupon code.')
        return
      }
      setBusy(true)
      try {
        const res = await fetch('/api/coupons/validate', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ code: value, qty, email: email.trim() || undefined, mobile: normalizeMobile(mobile) || undefined }),
        })
        const r = (await res.json().catch(() => ({}))) as { ok?: boolean; code?: string; discountPaise?: number; summary?: string; message?: string }
        if (r.ok && r.code && r.discountPaise) {
          onChange({ code: r.code, discountPaise: r.discountPaise, summary: r.summary ?? '' }, null)
          setCode(r.code)
        } else onChange(null, r.message ?? 'That code didn’t work.')
      } catch {
        onChange(null, 'We couldn’t check that code. Please try again.')
      } finally {
        setBusy(false)
      }
    },
    [qty, email, mobile, onChange],
  )

  // Apply a code chosen from an offer once; re-check when the quantity changes (percent coupons scale).
  const latest = useRef({ apply, code: applied?.code ?? null })
  useLayoutEffect(() => {
    latest.current = { apply, code: applied?.code ?? null }
  })
  useEffect(() => {
    const c = latest.current.code ?? (prefill || null)
    if (!c) return
    const t = window.setTimeout(() => void latest.current.apply(c), 0)
    return () => clearTimeout(t)
  }, [qty, prefill])

  const remove = () => {
    onChange(null, null)
    setCode('')
    try {
      sessionStorage.removeItem(COUPON_PREFILL_KEY)
    } catch {
      /* ignore */
    }
  }

  if (applied)
    return (
      <div className="mt-[18px] flex items-center gap-3 rounded-[16px] border border-[rgba(47,107,46,.35)] bg-[rgba(47,107,46,.08)] px-4 py-3" role="status">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2F6B2E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        <span className="flex-1 text-sm font-semibold text-body">
          <strong className="tracking-[.06em] text-ink">{applied.code}</strong> applied — you save <strong className="text-veg">{formatPaise(applied.discountPaise)}</strong>
          {applied.summary && <span className="co-hint block">{applied.summary}</span>}
        </span>
        <button type="button" onClick={remove} disabled={disabled} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-bold text-brown underline">
          Remove
        </button>
      </div>
    )

  return (
    <div className="mt-[18px]">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="cursor-pointer border-0 bg-transparent p-0 text-sm font-bold text-brown underline underline-offset-[3px]">
          Have a coupon code?
        </button>
      ) : (
        <div>
          <label htmlFor={id} className="co-lbl">
            Coupon code
          </label>
          <div className="flex gap-2.5">
            <input
              id={id}
              className="co-inp flex-1 font-bold uppercase tracking-[.08em]"
              value={code}
              autoComplete="off"
              spellCheck={false}
              maxLength={24}
              placeholder="e.g. DIWALI20"
              aria-invalid={!!notice}
              aria-describedby={notice ? `${id}-msg` : undefined}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                // Enter applies the code instead of submitting the checkout form.
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void apply(code)
                }
              }}
            />
            <button
              type="button"
              onClick={() => void apply(code)}
              disabled={busy || disabled}
              className="h-[52px] cursor-pointer rounded-[14px] border-2 border-brown bg-transparent px-5 text-[14px] font-extrabold text-brown hover:bg-brown hover:text-[#FFF3DA] disabled:cursor-wait disabled:opacity-60"
            >
              {busy ? 'Checking…' : 'Apply'}
            </button>
          </div>
          {notice && (
            <p id={`${id}-msg`} role="alert" className="m-0 mt-2 text-[13px] font-semibold text-[#8A2A16]">
              {notice}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
