import { useRef, useState, type CSSProperties } from 'react'
import { ScrollTrigger, useDrawLines, useMotion, useParallax, useSectionReveal } from '../../animations'
import { assets, site } from '../../content/site'
import { Icon } from '../ui/Icon'
import { SectionHeading } from '../ui/SectionHeading'
import { Img } from '../ui/Img'

const { advantage } = site

/**
 * The sachet advantage: sticky sachet left, 5 USP rows right. The row at the
 * viewport centre turns its number gold and tilts the sachet (−8° + 4° × index).
 * Below 768px the sachet is not sticky. Scroll also floats the sachet (parallax wrapper,
 * so it doesn't fight the tilt) and draws a gold line under each row as it passes the centre.
 */
export function SachetAdvantage() {
  const root = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  useSectionReveal(root)
  useParallax(root)
  useDrawLines(root)

  useMotion(root, () => {
    root.current?.querySelectorAll<HTMLElement>('[data-usp]').forEach((row, i) => {
      ScrollTrigger.create({
        trigger: row,
        start: 'top center',
        end: 'bottom center',
        onToggle: (self) => self.isActive && setActive(i),
      })
    })
  })

  return (
    <section
      ref={root}
      id={advantage.id}
      aria-labelledby="h-adv"
      className="relative bg-cream pb-20 pt-24 md:pb-[120px] md:pt-[130px]"
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-10 px-[6%] md:flex-row md:items-start md:gap-[60px]">
        <div className="flex flex-col items-start md:sticky md:top-[90px] md:flex-[1_1_420px]">
          <SectionHeading id="h-adv" eyebrow={advantage.eyebrow} lines={advantage.titleLines} accent={advantage.titleAccent} />
          <div data-reveal="up" style={{ '--d': '.3s' } as CSSProperties} className="relative mt-9 w-[min(340px,80%)] max-md:mx-auto max-md:w-[min(260px,70%)]">
            <div
              aria-hidden="true"
              className="absolute inset-x-[10%] -bottom-3.5 h-[26px] rounded-full"
              style={{ background: 'radial-gradient(closest-side, rgba(60,35,18,.32), rgba(60,35,18,0))' }}
            />
            <div data-parallax="40" data-parallax-rotate="3">
            <Img
              src={assets.sachetFront}
              alt={advantage.sachetAlt}
              width={620}
              height={908}
              loading="lazy"
              decoding="async"
              className="relative block h-auto w-full drop-shadow-[0_20px_26px_rgba(74,36,22,.2)]"
              style={{
                transform: `rotate(${-8 + active * 4}deg) translateY(${(active % 2) * -6}px)`,
                transition: 'transform .9s cubic-bezier(.19,1,.22,1)',
              }}
            />
            </div>
          </div>
        </div>

        <ol className="m-0 flex list-none flex-col p-0 md:flex-[1_1_520px] md:pt-[30px]">
          {advantage.usps.map((u, i) => {
            const on = active === i
            return (
              <li
                key={u.title}
                data-usp
                data-reveal="up"
                style={{ '--d': `${(0.12 + i * 0.08).toFixed(2)}s` } as CSSProperties}
                className="relative flex items-start gap-4 border-b border-gold-text/22 py-7 md:gap-[26px] md:py-[34px]"
              >
                <span aria-hidden="true" data-draw className="absolute inset-x-0 -bottom-px h-[2px] bg-gold" />
                <span
                  aria-hidden="true"
                  data-num={`0${i + 1}`}
                  className="min-w-12 font-display text-[34px] font-extrabold leading-none transition-colors duration-500 md:min-w-[70px] md:text-[44px]"
                  style={{ color: on ? '#C9962B' : 'rgba(122,88,18,.3)' }}
                />
                <span
                  className="flex size-12 flex-none items-center justify-center rounded-full border-[1.5px] border-gold transition-colors duration-500 md:size-14"
                  style={{ background: on ? '#F3E3C8' : 'transparent' }}
                >
                  <Icon name={u.icon} />
                </span>
                <div className="transition-transform duration-700 ease-[cubic-bezier(.19,1,.22,1)]" style={{ transform: on ? 'translateX(8px)' : 'none' }}>
                  <h3 className="m-0 text-lg font-bold text-ink md:text-[22px]">{u.title}</h3>
                  <p className="mt-2 max-w-[440px] text-[15px] font-medium leading-[1.6] text-body md:text-base">{u.text}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
