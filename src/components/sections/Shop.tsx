import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useParallax, useSectionReveal } from '../../animations'
import { assets, formatPaise, MAX_QTY, MRP_PAISE, PRICE_PAISE, SACHETS_PER_BOX, SAVE_PAISE, site } from '../../content/site'
import { useNavigate } from 'react-router'
import { selectCount, useCart } from '../../store/cart'
import { useUi } from '../../store/ui'
import { Button } from '../ui/Button'
import { SectionHeading } from '../ui/SectionHeading'
import { VegMark } from '../ui/VegMark'
import './shop.css'
import { Img } from '../ui/Img'
import { DeliveryCheck } from './DeliveryCheck'

const { shop } = site
const d = (s: number) => ({ '--d': `${s.toFixed(2)}s` }) as CSSProperties
/** ≈ ₹80 — selling price per sachet, rounded to whole rupees. */
const perSachetRupees = Math.round(PRICE_PAISE / SACHETS_PER_BOX / 100)

/**
 * Shop: 3 sachets fan out on enter (and float with scroll), price × quantity (the amounts tick
 * when it changes), Add to cart / Buy now wired to the cart store. The homepage section, and
 * with `page` the top of /shop (h1 heading, less top space).
 */
export function Shop({ page = false }: { page?: boolean }) {
  const root = useRef<HTMLElement>(null)
  const [qty, setQty] = useState(1)
  // The price ticks only after the visitor changes the quantity (not on first render).
  const [ticked, setTicked] = useState(false)
  const changeQty = (next: (q: number) => number) => {
    setTicked(true)
    setQty(next)
  }
  const [flash, setFlash] = useState<'add' | null>(null)
  const [status, setStatus] = useState('')
  const add = useCart((s) => s.add)
  const setCartQty = useCart((s) => s.setCartQty)
  const openCart = useUi((s) => s.openCart)
  const navigate = useNavigate()
  useSectionReveal(root)
  useParallax(root)

  useEffect(() => {
    if (!flash) return
    const t = window.setTimeout(() => setFlash(null), 2000)
    return () => clearTimeout(t)
  }, [flash])

  const boxes = (n: number) => `${n} ${n === 1 ? 'box' : 'boxes'}`

  const onAdd = () => {
    add(qty)
    const count = selectCount(useCart.getState())
    setFlash('add')
    setStatus(`Added ${boxes(qty)} to your cart. Cart now has ${boxes(count)}.`)
    openCart()
  }

  /** Buy now: the cart becomes this quantity (single product), then straight to checkout. */
  const onBuy = () => {
    setCartQty(qty)
    navigate('/checkout')
  }

  return (
    <section ref={root} id={shop.id} aria-labelledby="h-shop" className={`relative overflow-hidden bg-cream ${page ? 'pb-20 pt-6 md:pb-24 md:pt-10' : 'pb-24 pt-20 md:pb-[130px] md:pt-[120px]'}`}>
      <div className="mx-auto flex max-w-[1440px] flex-col items-center gap-10 px-[6%] lg:flex-row lg:gap-[60px]">
        {/* Fanned sachets */}
        <div data-parallax="48" className="relative aspect-[1/.85] w-full max-w-[620px] lg:flex-[1_1_460px]">
          <div
            aria-hidden="true"
            data-parallax="0"
            data-parallax-scale="1.25"
            className="absolute inset-x-[8%] bottom-[2%] top-[8%] rounded-full"
            style={{ background: 'radial-gradient(closest-side, rgba(201,150,43,.22), rgba(201,150,43,0))' }}
          />
          {(['shop-fan-1', 'shop-fan-3', 'shop-fan-2'] as const).map((cls) => {
            const front = cls === 'shop-fan-2'
            return (
              <Img
                key={cls}
                src={assets.sachetFront}
                alt={front ? shop.sachetsAlt : ''}
                width={620}
                height={908}
                loading="lazy"
                decoding="async"
                className={`shop-fan ${cls}`}
                style={{
                  filter: front ? 'drop-shadow(0 24px 30px rgba(74,36,22,.26))' : 'drop-shadow(0 18px 24px rgba(74,36,22,.18))',
                }}
              />
            )
          })}
        </div>

        {/* Product info */}
        <div className="w-full max-w-[560px] lg:flex-[1_1_440px]">
          <SectionHeading
            as={page ? 'h1' : 'h2'}
            id="h-shop"
            eyebrow={shop.eyebrow}
            lines={shop.titleLines}
            accent={shop.titleAccent}
            sizeClass="text-[clamp(34px,3.6vw,54px)] leading-[1.08]"
          />
          <p data-reveal="up" style={d(0.2)} className="mt-[18px] text-base font-semibold text-body">
            {shop.packLine}
          </p>
          {/* Price block (Shop_PriceBlock_snippet.html): all three amounts scale with the quantity */}
          <div data-reveal="up" style={d(0.3)} className="mt-6">
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="text-[40px] font-extrabold leading-none text-ink md:text-[48px]">
                <span className="sr-only">{shop.price.sellingLabel} </span>
                <span key={qty} className={ticked ? 'tick-in' : undefined}>
                  {formatPaise(PRICE_PAISE * qty)}
                </span>
              </span>
              <span className="inline-flex flex-col gap-[3px]">
                <s className="text-[19px] font-semibold text-[#7D6450] decoration-[#A3392B] decoration-2">
                  <span className="sr-only">{shop.price.mrpLabel} </span>
                  {formatPaise(MRP_PAISE * qty, 'never')}
                </s>
                <span className="text-[11.5px] font-semibold text-muted">{shop.price.mrpNote}</span>
              </span>
              <span className="rounded-full bg-veg px-3.5 py-2 text-[13px] font-extrabold tracking-[.06em] text-white">
                {shop.price.badge}
              </span>
            </div>
            <p className="mt-2.5 text-sm font-bold text-veg">
              {shop.price.save(formatPaise(SAVE_PAISE * qty))}{' '}
              <span className="font-semibold text-muted">{shop.price.perSachet(`₹${perSachetRupees}`)}</span>
            </p>
          </div>
          <ul data-reveal="up" style={d(0.35)} className="m-0 mt-[18px] flex list-none flex-wrap gap-2 p-0">
            {shop.tags.map((t) => (
              <li key={t} className="rounded-full border border-gold/35 bg-card px-3.5 py-[7px] text-xs font-bold text-ink">
                {t}
              </li>
            ))}
            <li className="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-card px-3.5 py-[7px] text-xs font-bold text-ink">
              <VegMark />
              {shop.vegTag}
            </li>
          </ul>

          <div data-reveal="up" style={d(0.45)} className="mt-[30px] flex flex-wrap items-center gap-3.5">
            <div role="group" aria-label={shop.qtyLabel} className="flex h-14 items-center rounded-full border-2 border-brown">
              <button
                type="button"
                aria-label={shop.decrease}
                disabled={qty <= 1}
                onClick={() => changeQty((q) => Math.max(1, q - 1))}
                className="size-[52px] cursor-pointer rounded-full border-0 bg-transparent text-[22px] font-bold text-brown disabled:cursor-not-allowed disabled:opacity-40"
              >
                −
              </button>
              <output aria-live="polite" aria-label={`${shop.qtyLabel}: ${qty}`} className="min-w-[34px] text-center text-lg font-extrabold text-ink">
                {qty}
              </output>
              <button
                type="button"
                aria-label={shop.increase}
                disabled={qty >= MAX_QTY}
                onClick={() => changeQty((q) => Math.min(MAX_QTY, q + 1))}
                className="size-[52px] cursor-pointer rounded-full border-0 bg-transparent text-[22px] font-bold text-brown disabled:cursor-not-allowed disabled:opacity-40"
              >
                +
              </button>
            </div>
            <Button onClick={onAdd} className="min-w-[150px] !px-8 !py-[18px]">
              {flash === 'add' ? shop.added : shop.addToCart}
            </Button>
            <Button onClick={onBuy} variant="secondary" className="min-w-[124px]">
              {shop.buyNow}
            </Button>
          </div>
          <p role="status" className="sr-only">
            {status}
          </p>
          <p data-reveal="up" style={d(0.55)} className="mt-[18px] text-[13px] font-medium text-muted">
            {shop.note}
          </p>
          <DeliveryCheck qty={qty} />
        </div>
      </div>
    </section>
  )
}
