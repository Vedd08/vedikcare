import { useRef } from 'react'
import { gsap, useMotion, useParallax, useReveal, useSplitReveal } from '../../animations'
import { assets, site } from '../../content/site'
import { AssetImage } from '../ui/AssetImage'
import { Eyebrow } from '../ui/Eyebrow'

const { whenTo } = site

/** 3 lifestyle cards that tilt slightly (2D rotate/translate) toward the pointer. */
export function WhenToUse() {
  const root = useRef<HTMLElement>(null)
  useReveal(root, { selector: '[data-card]', stagger: 0.12 })
  useParallax(root)
  useSplitReveal(root, { selector: '[data-wt-title]' })

  useMotion(root, (c) => {
    if (c.reduceMotion || !c.isDesktop || !c.finePointer || !root.current) return
    const cleanups = (gsap.utils.toArray<HTMLElement>('[data-tilt-card]', root.current)).map((card) => {
      const o = { duration: 0.8, ease: 'power3.out' }
      const rTo = gsap.quickTo(card, 'rotation', o)
      const xTo = gsap.quickTo(card, 'x', o)
      const yTo = gsap.quickTo(card, 'y', o)
      const move = (e: PointerEvent) => {
        const r = card.getBoundingClientRect()
        const nx = (e.clientX - r.left) / r.width - 0.5
        const ny = (e.clientY - r.top) / r.height - 0.5
        rTo(nx * 4)
        xTo(nx * 10)
        yTo(ny * 10 - 6)
      }
      const leave = () => {
        rTo(0)
        xTo(0)
        yTo(0)
      }
      card.addEventListener('pointermove', move)
      card.addEventListener('pointerleave', leave)
      return () => {
        card.removeEventListener('pointermove', move)
        card.removeEventListener('pointerleave', leave)
      }
    })
    return () => cleanups.forEach((f) => f())
  })

  return (
    <section ref={root} aria-labelledby="wt-title" className="relative bg-sand py-24 lg:py-36">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Eyebrow>{whenTo.eyebrow}</Eyebrow>
            <h2
              id="wt-title"
              data-wt-title
              className="mt-4 text-[clamp(2.6rem,5.6vw,5.2rem)] font-normal leading-[0.98] text-cocoa-deep"
            >
              {whenTo.title}
            </h2>
          </div>
        </div>

        <ul className="mt-14 grid gap-10 sm:grid-cols-3 sm:gap-5 lg:mt-20 lg:gap-8">
          {whenTo.cards.map((card, i) => {
            const img = assets[card.image as keyof typeof assets]
            return (
              <li data-card key={card.title} className={i === 1 ? 'sm:mt-16' : ''}>
                <article data-tilt-card className="group">
                  <div className="relative overflow-hidden rounded-[28px] bg-cream">
                    <div data-parallax="0.06" className="scale-[1.12]">
                      <AssetImage
                        src={img.src}
                        label={img.label}
                        ratio={img.ratio}
                        alt={`${card.title}: VedikCare chocolate protein shake`}
                        className="rounded-none"
                        sizes="(min-width: 640px) 33vw, 100vw"
                      />
                    </div>
                    <span className="absolute left-5 top-5 grid size-11 place-items-center rounded-full bg-cream/90 text-xs font-bold text-cocoa backdrop-blur">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h3 className="mt-6 text-[clamp(1.6rem,2.4vw,2.2rem)] font-normal leading-tight text-cocoa-deep">
                    {card.title}
                  </h3>
                  <p className="mt-2 max-w-xs text-[0.98rem] leading-relaxed text-cocoa-soft">{card.text}</p>
                </article>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
