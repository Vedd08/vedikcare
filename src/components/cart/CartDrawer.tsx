import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { getLenis } from '../../animations'
import { assets, COD_FEE_PAISE, DISCOUNT_PERCENT, formatPaise, MAX_QTY, PRICE_PAISE, site } from '../../content/site'
import { COD_ENABLED, WHATSAPP_ENABLED } from '../../lib/features'
import { computeTotals, FREE_DELIVERY } from '../../shared/pricing'
import { trackAddToCart } from '../../lib/metaPixel'
import { PRODUCT_SKU, selectCount, useCart } from '../../store/cart'
import { useUi } from '../../store/ui'
import CartReminder from './CartReminder'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

/** Lock page scroll (Lenis + native) without the page jumping when the scrollbar disappears. */
function lockScroll(lock: boolean) {
  const html = document.documentElement
  if (lock) {
    const gap = window.innerWidth - html.clientWidth
    html.style.overflow = 'hidden'
    if (gap > 0) html.style.paddingRight = `${gap}px`
    getLenis()?.stop()
  } else {
    html.style.overflow = ''
    html.style.paddingRight = ''
    getLenis()?.start()
  }
}

/** Slide-in cart (CartDrawer.dc.html): dialog with focus trap, Esc to close, page scroll paused. */
export default function CartDrawer() {
  const open = useUi((s) => s.cartOpen)
  const close = useUi((s) => s.closeCart)
  const line = useCart((s) => s.items.find((i) => i.sku === PRODUCT_SKU))
  const count = useCart(selectCount)
  const setQty = useCart((s) => s.setQty)
  const remove = useCart((s) => s.remove)
  const add = useCart((s) => s.add)
  const panelRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    returnFocus.current = document.activeElement as HTMLElement | null
    lockScroll(true)
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.key !== 'Tab' || !panelRef.current) return
      const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      lockScroll(false)
      // Back to whatever opened the drawer (cart icon / Add to cart), if it's still on the page.
      const back = returnFocus.current
      if (back && document.contains(back)) back.focus({ preventScroll: true })
    }
  }, [open, close])

  const t = line ? computeTotals(line.qty, FREE_DELIVERY) : null

  return (
    <div className="cart-drawer fixed inset-0 z-[60]" data-open={open} inert={!open} aria-hidden={!open || undefined}>
      <button type="button" tabIndex={-1} aria-label="Close cart" onClick={close} className="cart-backdrop absolute inset-0 size-full cursor-pointer border-0 bg-[rgba(43,20,11,.45)] p-0" />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className="cart-panel absolute inset-y-0 right-0 flex w-[min(460px,100%)] flex-col bg-[#F6EEE4] text-ink shadow-[-24px_0_60px_rgba(43,20,11,.3)]"
      >
        <div className="flex items-center justify-between border-b border-gold-text/20 px-7 pb-[18px] pt-6 max-sm:px-5">
          <h2 id="cart-title" className="m-0 font-display text-[28px] font-extrabold">
            Your cart <span className="font-sans text-[15px] font-semibold text-muted">({count})</span>
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Close cart"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-[#EADCC8] hover:bg-[#E0CDB3]"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4A2416" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {line && t ? (
          <>
            <div className="flex-1 overflow-auto px-7 py-[22px] max-sm:px-5" data-lenis-prevent>
              <div className="flex gap-[18px] border-b border-gold-text/18 pb-[22px]">
                <div className="flex h-28 w-24 flex-none items-center justify-center rounded-2xl bg-sand">
                  <img src={assets.sachetFront} alt="" width={620} height={908} className="h-auto w-[68px] -rotate-6 drop-shadow-[0_6px_8px_rgba(74,36,22,.2)]" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="m-0 text-base font-bold leading-[1.3]">{site.product.name} — Chocolate</h3>
                  <p className="mt-1 text-[13px] font-medium text-muted">Box of 28 sachets × 36 g</p>
                  <div className="mt-3.5 flex items-center justify-between gap-2.5">
                    <div role="group" aria-label="Quantity (boxes)" className="flex h-[42px] items-center rounded-full border-[1.5px] border-brown/35">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={line.qty <= 1}
                        onClick={() => setQty(line.sku, line.qty - 1)}
                        className="size-10 cursor-pointer border-0 bg-transparent text-xl font-bold text-brown disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        −
                      </button>
                      <output aria-live="polite" className="min-w-[26px] text-center text-[15px] font-extrabold">
                        {line.qty}
                      </output>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={line.qty >= MAX_QTY}
                        onClick={() => setQty(line.sku, line.qty + 1)}
                        className="size-10 cursor-pointer border-0 bg-transparent text-xl font-bold text-brown disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                    <div className="text-right">
                      <div className="text-[17px] font-extrabold">{formatPaise(t.subtotalPaise)}</div>
                      <s className="text-xs font-semibold text-[#7D6450] decoration-[#A3392B]">
                        <span className="sr-only">MRP </span>
                        {formatPaise(t.mrpPaise, 'never')}
                      </s>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(line.sku)}
                    className="mt-2.5 cursor-pointer border-0 bg-transparent px-0 py-1 text-[12.5px] font-semibold text-muted underline hover:text-ink"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <div className="mt-[18px] flex items-center gap-2.5 rounded-2xl bg-[rgba(47,107,46,.08)] px-4 py-3.5 text-[13.5px] font-bold text-veg">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2F6B2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 12l-8 8-8-8 8-8h8zM15 9h.01" />
                </svg>
                {DISCOUNT_PERCENT}% off applied — you save {formatPaise(t.discountPaise)}
              </div>
              {WHATSAPP_ENABLED && <CartReminder qty={line.qty} />}
            </div>
            <div className="border-t border-gold-text/20 bg-[#FBF5EC] px-7 pb-[26px] pt-5 max-sm:px-5">
              <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 text-sm font-medium text-body">
                <dt>MRP total</dt>
                <dd className="m-0 text-right">{formatPaise(t.mrpPaise, 'never')}</dd>
                <dt>Discount ({DISCOUNT_PERCENT}%)</dt>
                <dd className="m-0 text-right font-bold text-veg">− {formatPaise(t.discountPaise)}</dd>
                <dt>Delivery</dt>
                <dd className="m-0 text-right font-bold text-veg">Free</dd>
                <dt className="border-t border-gold-text/20 pt-2 text-[17px] font-extrabold text-ink">Total</dt>
                <dd className="m-0 border-t border-gold-text/20 pt-2 text-right text-xl font-extrabold text-ink">{formatPaise(t.totalPaise)}</dd>
              </dl>
              <p className="mt-1 text-right text-[11.5px] font-medium text-muted">Inclusive of all taxes</p>
              <Link
                to="/checkout"
                onClick={close}
                className="mt-4 flex items-center justify-center gap-2.5 rounded-full bg-brown p-[18px] text-base font-extrabold text-[#FFF3DA] no-underline hover:bg-cocoa-deep"
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFF3DA" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
                Checkout securely →
              </Link>
              <p className="mt-3 text-center text-xs font-medium text-muted">
                {COD_ENABLED
                  ? `Free delivery · pay online via Razorpay, or cash on delivery for ${formatPaise(COD_FEE_PAISE, 'never')} extra`
                  : 'Free delivery · prepaid only · UPI, cards, netbanking & wallets via Razorpay'}
              </p>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-[30px] text-center">
            <img src={assets.sachetTornBody} alt="" width={620} height={908} className="h-auto w-[110px] -rotate-8 opacity-85" />
            <h3 className="mt-[22px] font-display text-[26px] font-extrabold">Your cart is empty</h3>
            <p className="mt-2 max-w-[300px] text-[15px] font-medium leading-[1.6] text-body">One sachet. One perfect shake. Let’s fix that.</p>
            <button
              type="button"
              onClick={() => {
                add(1)
                trackAddToCart(1)
              }}
              className="mt-[22px] cursor-pointer rounded-full border-0 bg-brown px-7 py-4 text-[15px] font-extrabold text-[#FFF3DA] hover:bg-cocoa-deep"
            >
              Add a box — {formatPaise(PRICE_PAISE)}
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}
