import { useRef, useState } from 'react'
import { gsap, useMotion, useReveal, useSplitReveal } from '../../animations'
import { assets, CHECKOUT_URL, formatINR, PRICE, site } from '../../content/site'
import { GoldRings, VegMark } from '../svg/Decor'
import { AssetImage } from '../ui/AssetImage'
import { Eyebrow } from '../ui/Eyebrow'
import { MagneticButton } from '../ui/MagneticButton'

const { shop, product } = site
// Final fan positions (static state; GSAP animates *from* a stacked pile).
const FAN = [
  { r: -30, x: -62, y: 6 },
  { r: -15, x: -32, y: -4 },
  { r: 0, x: 0, y: -10 },
  { r: 15, x: 32, y: -4 },
  { r: 30, x: 62, y: 6 },
]

/** Box with sachets fanning out behind it, price, quantity stepper and Buy (UI only). */
export function Shop() {
  const root = useRef<HTMLElement>(null)
  const [qty, setQty] = useState(1)
  useReveal(root, { selector: '[data-shop-reveal]' })
  useSplitReveal(root, { selector: '[data-shop-title]' })

  useMotion(root, (c) => {
    if (c.reduceMotion || !root.current) return
    const q = gsap.utils.selector(root)
    const tl = gsap.timeline({
      defaults: { ease: 'expo.out' },
      scrollTrigger: { trigger: q('[data-stage]')[0], start: 'top 70%', once: true },
    })
    tl.from(q('[data-box]'), { y: 80, autoAlpha: 0, duration: 1.3 })
      .from(q('[data-stage-rings]'), { scale: 0.7, autoAlpha: 0, duration: 1.6 }, 0)
      .from(
        q('[data-fan]'),
        { rotation: 0, x: 0, y: 70, autoAlpha: 0, duration: 1.4, stagger: { each: 0.08, from: 'center' } },
        0.35,
      )
  })

  // TODO: confirm with client — wire this to the real checkout (cart / payment link).
  const onBuy = () => {
    console.info(`[VedikCare] Buy clicked: ${qty} box(es). Checkout not connected yet.`)
  }

  const total = PRICE.amount * qty
  const perSachet = Math.round(PRICE.amount / product.sachetsPerBox)

  return (
    <section id="shop" ref={root} aria-labelledby="shop-title" className="relative overflow-x-clip bg-cream py-24 lg:py-36">
      <div className="mx-auto grid max-w-[1440px] items-center gap-16 px-5 sm:px-8 lg:grid-cols-2 lg:gap-12 lg:px-12">
        {/* Stage */}
        <div data-stage className="relative mx-auto aspect-square w-full max-w-[600px]">
          <div className="absolute left-1/2 top-1/2 w-[110%] -translate-x-1/2 -translate-y-1/2">
            <div data-stage-rings>
              <GoldRings className="w-full text-gold/60" />
            </div>
          </div>
          {/* Fanned sachets */}
          {FAN.map((f, i) => (
            <div key={i} className="absolute bottom-[36%] left-1/2 w-[30%] -translate-x-1/2" style={{ zIndex: i === 2 ? 3 : i === 1 || i === 3 ? 2 : 1 }}>
              <div
                data-fan
                style={{ transform: `translate(${f.x}%, ${f.y}%) rotate(${f.r}deg)`, transformOrigin: '50% 100%' }}
              >
                <AssetImage
                  src={assets.sachetFront.src}
                  label={i === 2 ? assets.sachetFront.label : 'Sachet'}
                  ratio={assets.sachetFront.ratio}
                  alt=""
                  className="drop-shadow-[0_20px_30px_rgba(43,20,11,0.25)]"
                />
              </div>
            </div>
          ))}
          {/* Box */}
          <div className="absolute bottom-[6%] left-1/2 z-10 w-[72%] -translate-x-1/2">
            <div data-box>
              <AssetImage
                src={assets.box.src}
                label={assets.box.label}
                ratio={assets.box.ratio}
                alt={`${product.fullName} — box of ${product.sachetsPerBox} sachets × ${product.sachetGrams} g`}
                className="drop-shadow-[0_40px_50px_rgba(43,20,11,0.3)]"
              />
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="lg:pl-8">
          <div data-shop-reveal>
            <Eyebrow>{shop.eyebrow}</Eyebrow>
          </div>
          <h2
            id="shop-title"
            data-shop-title
            className="mt-4 text-[clamp(2.8rem,5.4vw,5.2rem)] font-normal leading-[0.95] text-cocoa-deep"
          >
            {shop.title}
            <br />
            <em className="font-light text-cocoa">{shop.flavour}</em>
          </h2>

          <p data-shop-reveal className="mt-6 text-lg text-cocoa-soft">
            <span className="font-semibold text-cocoa-deep">{shop.packLine}</span> · {shop.netLine}
          </p>

          <ul data-shop-reveal className="mt-6 flex flex-wrap gap-2">
            {shop.tags.map((t, i) => (
              <li
                key={t}
                className="flex items-center gap-2 rounded-full border border-cocoa/15 bg-warm px-4 py-2 text-[0.8rem] font-semibold text-cocoa"
              >
                {i === 0 && <VegMark className="size-3.5" />}
                {t}
              </li>
            ))}
          </ul>

          <div data-shop-reveal className="mt-10 rounded-[28px] border border-cocoa/10 bg-warm p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="eyebrow text-cocoa-soft">{PRICE.label}</span>
                <p className="mt-1 font-display text-[3.2rem] font-light leading-none text-cocoa-deep">
                  {PRICE.symbol}
                  {formatINR(PRICE.amount)}
                </p>
                <p className="mt-2 text-sm text-cocoa-soft">
                  per box of {product.sachetsPerBox} · ≈ {PRICE.symbol}
                  {perSachet} per sachet
                </p>
              </div>

              {/* Quantity stepper */}
              <div>
                <span id="qty-label" className="eyebrow mb-2 block text-cocoa-soft">
                  {shop.qtyLabel}
                </span>
                <div role="group" aria-labelledby="qty-label" className="flex items-center rounded-full border border-cocoa/20">
                  <button
                    type="button"
                    className="grid size-12 place-items-center rounded-full text-xl text-cocoa transition-colors hover:bg-sand disabled:opacity-30"
                    onClick={() => setQty((v) => Math.max(1, v - 1))}
                    disabled={qty <= 1}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <output aria-live="polite" className="w-10 text-center text-lg font-bold tabular-nums text-cocoa-deep">
                    {qty}
                  </output>
                  <button
                    type="button"
                    className="grid size-12 place-items-center rounded-full text-xl text-cocoa transition-colors hover:bg-sand disabled:opacity-30"
                    onClick={() => setQty((v) => Math.min(shop.maxQty, v + 1))}
                    disabled={qty >= shop.maxQty}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-col gap-4 border-t border-cocoa/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-cocoa-soft">
                Total{' '}
                <span className="font-display text-2xl text-cocoa-deep">
                  {PRICE.symbol}
                  {formatINR(total)}
                </span>
              </p>
              {/* TODO: confirm with client — CHECKOUT_URL is a placeholder until checkout exists. */}
              <MagneticButton href={CHECKOUT_URL === '#shop' ? undefined : CHECKOUT_URL} onClick={onBuy} size="lg" icon className="w-full sm:w-auto">
                {shop.buyLabel}
              </MagneticButton>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
