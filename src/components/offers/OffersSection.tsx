import { useEffect, useRef, type CSSProperties } from 'react'
import { getLenis, scrollToHash, ScrollTrigger, useSectionReveal } from '../../animations'
import { site } from '../../content/site'
import { SectionHeading } from '../ui/SectionHeading'
import { OfferCard } from './OfferCard'
import { useOffers } from './useOffers'

const d = (s: number) => ({ '--d': `${s.toFixed(2)}s` }) as CSSProperties

/** Homepage offers (managed in /admin/offers). Renders nothing when there are none. */
export function OffersSection() {
  const offers = useOffers()
  if (!offers?.length) return null
  return <OffersGrid offers={offers} />
}

function OffersGrid({ offers }: { offers: NonNullable<ReturnType<typeof useOffers>> }) {
  const root = useRef<HTMLElement>(null)
  useSectionReveal(root)

  // The section appears after the page's ScrollTriggers were measured: re-measure.
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      ScrollTrigger.refresh()
      getLenis()?.resize()
    })
    return () => cancelAnimationFrame(raf)
  }, [])

  const festive = offers.some((o) => o.kind === 'festive')
  const cols = offers.length === 1 ? 'lg:grid-cols-1' : offers.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-3'
  return (
    <section ref={root} id="offers" aria-labelledby="h-offers" className="relative bg-sand py-20 md:py-[110px]">
      <div className="mx-auto max-w-[1280px] px-[6%]">
        <SectionHeading
          id="h-offers"
          eyebrow={festive ? 'Festive offers' : 'Offers'}
          lines={[festive ? 'Celebrate with' : 'Save on your']}
          accent={festive ? 'something sweet.' : 'next box.'}
          align="center"
          sizeClass="text-[clamp(34px,3.6vw,54px)] leading-[1.08]"
        />
        <p data-reveal="up" style={d(0.15)} className="mx-auto mt-4 max-w-[52ch] text-center text-base font-semibold text-body">
          Tap a code to copy it. We’ll fill it in for you at checkout.
        </p>
        <div className={`mt-10 grid gap-5 ${cols} ${offers.length === 1 ? 'mx-auto max-w-[760px]' : ''}`}>
          {offers.map((o, i) => (
            <div key={o.id} data-reveal="up" style={d(0.2 + i * 0.08)}>
              <OfferCard offer={o} onShop={() => scrollToHash(`#${site.shop.id}`)} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
