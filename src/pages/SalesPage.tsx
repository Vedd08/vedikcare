import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link, useNavigate } from 'react-router'
import { useReducedMotion } from '../animations'
import { CartButton } from '../components/layout/StickyHeader'
import { MixingGlass } from '../components/sales/MixingGlass'
import { Logo } from '../components/ui/Logo'
import '../components/sales/sales.css'
import { DISCOUNT_PERCENT, formatPaise, PRICE_PAISE, SACHETS_PER_BOX, site } from '../content/site'
import { sales } from '../content/sales'
import { trackAddToCart } from '../lib/metaPixel'
import { HOME_PATH } from '../lib/paths'
import { computeTotals, FREE_DELIVERY, shippingLabel } from '../shared/pricing'
import { useCart } from '../store/cart'
import { useUi } from '../store/ui'

const { hero, no, sachet, inside, order, photos } = sales
const { nutrition, company, policies, footer } = site
const perShake = order.perShake(`₹${Math.round(PRICE_PAISE / SACHETS_PER_BOX / 100)}`)

/**
 * Sales page, the front page ("/"): one product, one offer.
 * No site menu; the price and Buy now are on the first screen and stay reachable in a bar below it.
 * The look comes from the pack: cocoa band, gold stripe, the "NO" block.
 */
export default function SalesPage() {
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const add = useCart((s) => s.add)
  const setCartQty = useCart((s) => s.setCartQty)
  const openCart = useUi((s) => s.openCart)
  const [qty, setQty] = useState(1)
  const [status, setStatus] = useState('')
  const heroBuy = useRef<HTMLButtonElement>(null)
  const orderRef = useRef<HTMLElement>(null)
  const barShown = useBar(heroBuy, orderRef)

  // Arriving at "/#order" (an empty cart, search results): the section didn't exist when the browser looked for it.
  useEffect(() => {
    const id = location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [])

  /** Buy now: the cart becomes this quantity (single product), then straight to checkout. */
  const buy = () => {
    setCartQty(qty)
    trackAddToCart(qty)
    void navigate('/checkout')
  }
  const addToCart = () => {
    add(qty)
    trackAddToCart(qty)
    setStatus(`Added ${order.boxes(qty)} to your cart.`)
    openCart()
  }

  const one = computeTotals(1, FREE_DELIVERY)
  const totals = computeTotals(qty, FREE_DELIVERY)

  return (
    <div className="sp">
      <header className="sp-head">
        <Logo markClass="h-9 md:h-11" wordClass="h-5 md:h-6" />
        <CartButton />
      </header>

      <main>
        <section className="sp-hero" aria-labelledby="sp-h1">
          <img {...photos.hero} sizes="(max-width: 899px) 100vw, 58vw" alt={hero.photoAlt} fetchPriority="high" className="sp-hero-photo" />
          <div className="sp-hero-copy">
            <h1 id="sp-h1">{hero.title}</h1>
            <p className="sp-hero-sub">{hero.sub}</p>
            <div className="sp-price">
              <strong>{formatPaise(one.subtotalPaise)}</strong>
              <span>
                <s>
                  <span className="sr-only">MRP </span>
                  {formatPaise(one.mrpPaise, 'never')}
                </s>{' '}
                {DISCOUNT_PERCENT}% off
              </span>
            </div>
            <p className="sp-price-note">
              Box of {SACHETS_PER_BOX} sachets. {perShake}.
            </p>
            <div className="sp-actions">
              <button ref={heroBuy} type="button" className="sp-btn sp-btn-gold" onClick={buy}>
                {hero.buy}
              </button>
              <a href="#inside" className="sp-link">
                {hero.more}
              </a>
            </div>
          </div>
        </section>

        <section className="sp-no" aria-label={`${no.big} ${no.items.join(', ')}`}>
          <p aria-hidden="true">
            <span className="sp-no-big">{no.big}</span>
            <span className="sp-no-items">
              {no.items.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </span>
          </p>
        </section>

        <section className="sp-sachet" aria-labelledby="sp-h-sachet">
          <img {...photos.sachets} sizes="(max-width: 899px) 100vw, 50vw" alt={sachet.photoAlt} loading="lazy" className="sp-sachet-photo" />
          <div className="sp-sachet-copy">
            <h2 id="sp-h-sachet">{sachet.title}</h2>
            <p>{sachet.text}</p>
            <table>
              <caption className="sr-only">{sachet.tableTitle}</caption>
              <thead>
                <tr>
                  {sachet.cols.map((c, i) => (i ? <th key={c} scope="col">{c}</th> : <td key="blank" />))}
                </tr>
              </thead>
              <tbody>
                {sachet.rows.map(([what, tub, ours]) => (
                  <tr key={what}>
                    <th scope="row">{what}</th>
                    <td>{tub}</td>
                    <td>{ours}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="inside" className="sp-inside" aria-labelledby="sp-h-inside">
          <h2 id="sp-h-inside">{inside.title}</h2>
          <div className="sp-sentence">
            {inside.lines.map((line, i) => (
              <p key={i}>
                {line.map((part) =>
                  typeof part === 'string' ? (
                    part
                  ) : (
                    <span key={part.word} className="sp-ing">
                      <img src={part.src} alt="" width={180} height={180} loading="lazy" />
                      {part.word}
                    </span>
                  ),
                )}
              </p>
            ))}
          </div>
          <p className="sp-probiotic">{inside.probiotic}</p>
          <details className="sp-details">
            <summary>{inside.listLabel}</summary>
            <p>{inside.list}</p>
            <p>{footer.allergen}</p>
          </details>
        </section>

        <section className="sp-make" aria-labelledby="sp-h-make">
          <h2 id="sp-h-make">{reduce ? sales.make.still : sales.make.title}</h2>
          <MixingGlass />
        </section>

        <section className="sp-nut" aria-labelledby="sp-h-nut">
          <h2 id="sp-h-nut">{sales.nutrition.title}</h2>
          <div>
            <table>
              <thead>
                <tr>
                  {sales.nutrition.cols.map((c) => (
                    <th key={c} scope="col">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {nutrition.rows.map(([name, , serve, rda]) => (
                  <tr key={name} data-main={name === 'Protein' || name === 'Added sugar' || undefined}>
                    <th scope="row">{name}</th>
                    <td>{serve}</td>
                    <td>{rda}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="sp-fine">
              {nutrition.batchNote} {nutrition.footnote}
            </p>
          </div>
        </section>

        <section ref={orderRef} id={order.id} className="sp-order" aria-labelledby="sp-h-order">
          <img {...photos.box} sizes="(max-width: 899px) 100vw, 50vw" alt={order.photoAlt} loading="lazy" className="sp-order-photo" />
          <div className="sp-order-copy">
            <h2 id="sp-h-order">{order.title}</h2>
            <fieldset>
              <legend className="sr-only">{order.legend}</legend>
              {order.options.map((n) => (
                <label key={n} className="sp-option">
                  <input type="radio" name="boxes" value={n} checked={qty === n} onChange={() => setQty(n)} />
                  <span className="sp-option-name">{order.boxes(n)}</span>
                  <span className="sp-option-shakes">{order.shakes(n * SACHETS_PER_BOX)}</span>
                  <span className="sp-option-price">{formatPaise(PRICE_PAISE * n)}</span>
                </label>
              ))}
            </fieldset>
            <dl className="sp-totals" aria-live="polite">
              <div>
                <dt>{order.mrp}</dt>
                <dd>
                  <s>{formatPaise(totals.mrpPaise, 'never')}</s>
                </dd>
              </div>
              <div>
                <dt>{order.save}</dt>
                <dd>
                  {formatPaise(totals.discountPaise)} ({DISCOUNT_PERCENT}%)
                </dd>
              </div>
              <div>
                <dt>{order.shipping}</dt>
                <dd>{shippingLabel(FREE_DELIVERY)}</dd>
              </div>
              <div className="sp-total">
                <dt>{order.total}</dt>
                <dd>{formatPaise(totals.totalPaise)}</dd>
              </div>
            </dl>
            <div className="sp-actions">
              <button type="button" className="sp-btn sp-btn-gold" onClick={buy}>
                {hero.buy}
              </button>
              <button type="button" className="sp-btn sp-btn-line" onClick={addToCart}>
                {order.add}
              </button>
            </div>
            <p role="status" className="sr-only">
              {status}
            </p>
            <p className="sp-order-note">
              {order.pay} {order.more}
            </p>
          </div>
        </section>

        <section className="sp-faq" aria-labelledby="sp-h-faq">
          <h2 id="sp-h-faq">{sales.faqTitle}</h2>
          <div>
            {sales.faq.map((f) => (
              <details key={f.q} className="sp-details">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="sp-foot">
        <div className="sp-foot-cos">
          {[company.marketedBy, company.manufacturedBy].map((c) => (
            <p key={c.title}>
              {c.title} <strong>{c.name}</strong>
              <br />
              {c.address}
              <br />
              FSSAI Lic. No. {c.fssai}
            </p>
          ))}
        </div>
        <nav aria-label="Policies">
          <Link to={HOME_PATH}>{sales.footer.home}</Link>
          {footer.columns.help.links.map((l) => (
            <Link key={l.key} to={policies[l.key]}>
              {l.label}
            </Link>
          ))}
        </nav>
        <p>{footer.copyright}</p>
      </footer>

      <div className="sp-bar" data-shown={barShown} inert={!barShown}>
        <p>
          <strong>{formatPaise(totals.subtotalPaise)}</strong>
          <span>
            {order.boxes(qty)}, {order.shakes(qty * SACHETS_PER_BOX)}
          </span>
        </p>
        <button type="button" className="sp-btn sp-btn-gold" onClick={buy}>
          {hero.buy}
        </button>
      </div>
    </div>
  )
}

/** The buy bar shows once the hero's button has scrolled away, except while the order section is on screen. */
function useBar(heroBuy: RefObject<HTMLElement | null>, orderRef: RefObject<HTMLElement | null>) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const btn = heroBuy.current
    const sec = orderRef.current
    if (!btn || !sec) return
    let raf = 0
    const check = () => {
      raf = 0
      const o = sec.getBoundingClientRect()
      const ordering = o.top < innerHeight * 0.75 && o.bottom > innerHeight * 0.35
      setShown(btn.getBoundingClientRect().bottom < 0 && !ordering)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check)
    }
    check()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [heroBuy, orderRef])
  return shown
}
