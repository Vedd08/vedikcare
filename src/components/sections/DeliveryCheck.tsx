import { useId, useState, type FormEvent } from 'react'
import { COD_FEE_PAISE, formatPaise } from '../../content/site'
import { COD_ENABLED, GUJARAT_ONLY } from '../../lib/features'
import { deliversTo, GUJARAT_ONLY_TEXT } from '../../shared/checkout'
import { etaText, LIVE_SHIPPING, PINCODE_KEY, useShippingQuote } from '../../lib/shipping'
import { OutsideGujarat } from '../ui/OutsideGujarat'

function remembered() {
  try {
    return sessionStorage.getItem(PINCODE_KEY) ?? ''
  } catch {
    return ''
  }
}

/**
 * "Check delivery": does Shadowfax deliver to this pincode, by when, and does it take cash on
 * delivery there. Delivery is free (prepaid); COD adds the flat COD charge. Renders nothing
 * while live shipping is off.
 */
export function DeliveryCheck({ qty }: { qty: number }) {
  const inputId = useId()
  const [draft, setDraft] = useState(remembered)
  const [pincode, setPincode] = useState(() => (/^[1-9]\d{5}$/.test(remembered()) ? remembered() : ''))
  const [invalid, setInvalid] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const quote = useShippingQuote(pincode, qty, refresh)
  if (!LIVE_SHIPPING) return null

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!/^[1-9]\d{5}$/.test(draft)) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    if (draft === pincode) setRefresh((n) => n + 1)
    setPincode(draft)
    try {
      sessionStorage.setItem(PINCODE_KEY, draft)
    } catch {
      /* storage blocked — fine */
    }
  }

  const eta = etaText(quote)

  return (
    <div className="mt-6 rounded-[18px] border border-gold/30 bg-card p-4">
      <form onSubmit={submit} noValidate className="flex flex-wrap items-center gap-2.5">
        <label htmlFor={inputId} className="text-[13px] font-extrabold text-ink">
          Check delivery
        </label>
        <input
          id={inputId}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value.replace(/\D/g, '').slice(0, 6))
            setInvalid(false)
          }}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="Pincode"
          aria-invalid={invalid || undefined}
          className="h-10 w-[120px] rounded-full border-[1.5px] border-brown/25 bg-cream px-4 text-sm font-semibold text-ink outline-none focus:border-gold aria-invalid:border-[#A3392B]"
        />
        <button type="submit" className="h-10 cursor-pointer rounded-full border-2 border-brown bg-transparent px-4 text-sm font-extrabold text-brown hover:bg-brown hover:text-btn-text">
          Check
        </button>
      </form>
      <p aria-live="polite" className="m-0 mt-2.5 text-[13px] font-semibold leading-[1.5]">
        {invalid && <span className="text-[#A3392B]">Enter a 6-digit pincode.</span>}
        {!invalid && quote.status === 'loading' && <span className="text-muted">Checking…</span>}
        {!invalid && quote.status === 'ok' && (
          <span className="text-veg">
            ✓ Delivers to {pincode}
            {eta ? ` · ${eta}` : ''}
            <span className="block text-body">
              Delivery: <strong className="text-ink">Free</strong>{COD_ENABLED && ' when you pay online'}
            </span>
            {COD_ENABLED && (
              <span className="block text-body">
                {quote.cod ? (
                  <>
                    Cash on delivery available: <strong className="text-ink">+ {formatPaise(COD_FEE_PAISE, 'never')}</strong> per order
                  </>
                ) : (
                  'Prepaid only for this pincode — no cash on delivery'
                )}
              </span>
            )}
          </span>
        )}
        {!invalid && quote.status === 'not_serviceable' && <span className="text-[#A3392B]">Sorry, we don’t deliver to {pincode} yet.{GUJARAT_ONLY ? ` ${GUJARAT_ONLY_TEXT}` : ''}</span>}
        {!invalid && quote.status === 'unavailable' && <span className="text-muted">Couldn’t check right now — please try again.</span>}
        {!invalid && quote.status === 'idle' && <span className="text-muted">Free delivery — check whether we deliver to your pincode and by when.</span>}
      </p>
      {!invalid && quote.status === 'not_serviceable' && !deliversTo(GUJARAT_ONLY, pincode) && <OutsideGujarat pincode={pincode} qty={qty} className="mt-3" />}
    </div>
  )
}
