import { useRef, type CSSProperties } from 'react'
import { gsap, useMotion, useParallax, useSectionReveal, useTilt } from '../../animations'
import { assets, site } from '../../content/site'
import { SectionHeading } from '../ui/SectionHeading'
import { Img } from '../ui/Img'

const { inside } = site
type Ingredient = { src: string | null; name: string; text: string }

function IngredientCard({ item, side, delay }: { item: Ingredient; side: 'left' | 'right'; delay: number }) {
  return (
    <li data-reveal={side} style={{ '--d': `${delay.toFixed(2)}s` } as CSSProperties}>
      <div data-tilt className="card flex items-center gap-4 rounded-[22px] border border-gold/28 bg-card px-[18px] py-3.5">
        {item.src ? (
          <Img
            src={item.src}
            alt=""
            width={180}
            height={180}
            loading="lazy"
            decoding="async"
            className="size-16 flex-none rounded-full md:size-[72px]"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-16 flex-none flex-col items-center justify-center rounded-full bg-brown text-[15px] font-extrabold leading-none text-[#F3D9A6] md:size-[72px]"
          >
            {inside.probioticBadge.big}
            <span className="mt-[3px] text-[9px] font-bold tracking-[.12em]">{inside.probioticBadge.small}</span>
          </span>
        )}
        <div>
          <h3 className="m-0 text-[17px] font-bold text-ink">{item.name}</h3>
          <p className="mt-1 text-sm font-medium leading-normal text-body">{item.text}</p>
        </div>
      </div>
    </li>
  )
}

/**
 * What's inside: 4 ingredient cards each side of the central sachet, sliding in
 * from their own side, plus 4 tag pills (one by one). Scroll turns the dashed ring and floats the
 * sachet; cards lean toward the cursor.
 * ≥1280: three columns · 768–1279: sachet on top, two card columns · <768: one column.
 */
export function WhatsInside() {
  const root = useRef<HTMLElement>(null)
  useSectionReveal(root)
  useParallax(root)
  useTilt(root)
  useMotion(root, (c) => {
    const ring = root.current?.querySelector('[data-ring]')
    if (!ring || c.reduceMotion) return
    gsap.fromTo(ring, { strokeDashoffset: 0 }, { strokeDashoffset: -420, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true } })
  })

  return (
    <section
      ref={root}
      id={inside.id}
      aria-labelledby="h-inside"
      className="relative overflow-hidden py-20 md:py-[120px]"
      style={{ background: 'linear-gradient(180deg, #EFE3D2 0%, #F3EADC 100%)' }}
    >
      <div className="mx-auto max-w-[1440px] px-[6%]">
        <div className="flex flex-col items-center text-center">
          <SectionHeading id="h-inside" eyebrow={inside.eyebrow} lines={inside.titleLines} accent={inside.titleAccent} align="center" />
          <p
            data-reveal="up"
            style={{ '--d': '.2s' } as CSSProperties}
            className="mt-[18px] max-w-[560px] text-base font-medium leading-[1.6] text-body md:text-lg"
          >
            {inside.intro}
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 items-center gap-[18px] md:mt-16 md:grid-cols-2 md:gap-x-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,300px)_minmax(0,1fr)] xl:gap-10">
          <ul className="m-0 flex list-none flex-col gap-[18px] p-0">
            {inside.left.map((g, i) => (
              <IngredientCard key={g.name} item={g} side="left" delay={0.2 + i * 0.1} />
            ))}
          </ul>

          <div
            data-reveal="up"
            style={{ '--d': '.15s' } as CSSProperties}
            className="flex justify-center py-16 max-xl:order-first md:col-span-2 xl:col-span-1 xl:py-0"
          >
            <div className="relative w-[200px] md:w-[220px] xl:w-[260px]">
              {/* The dashed ring: an SVG ellipse so scroll can run the dashes around it */}
              <svg aria-hidden="true" className="absolute -left-[18%] -top-[18%] h-[136%] w-[136%] overflow-visible">
                <ellipse data-ring cx="50%" cy="50%" rx="50%" ry="50%" fill="none" stroke="rgba(201,150,43,.45)" strokeWidth="1.5" strokeDasharray="5 5" />
              </svg>
              <div data-parallax="36" data-parallax-rotate="4">
              <Img
                src={assets.sachetFront}
                alt={inside.sachetAlt}
                width={620}
                height={908}
                loading="lazy"
                decoding="async"
                className="relative block h-auto w-full drop-shadow-[0_22px_28px_rgba(74,36,22,.22)]"
              />
              </div>
            </div>
          </div>

          <ul className="m-0 flex list-none flex-col gap-[18px] p-0">
            {inside.right.map((g, i) => (
              <IngredientCard key={g.name} item={g} side="right" delay={0.25 + i * 0.1} />
            ))}
          </ul>
        </div>

        <ul className="m-0 mt-14 flex list-none flex-wrap justify-center gap-3 p-0">
          {inside.tags.map((t, i) => (
            <li key={t} data-reveal="up" style={{ '--d': `${(0.5 + i * 0.08).toFixed(2)}s` } as CSSProperties} className="rounded-full border border-gold-text/40 px-[18px] py-2.5 text-[13px] font-bold text-brown">
              {t}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
