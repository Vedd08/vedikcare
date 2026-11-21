import { useRef } from 'react'
import { gsap, useMotion, useReveal, useSplitReveal } from '../../animations'
import { site } from '../../content/site'
import { GoldRings } from '../svg/Decor'
import { Icon } from '../svg/Icons'
import { Eyebrow } from '../ui/Eyebrow'

const { audience } = site

/** Cocoa section: curtain panel scales in, 4 tiles with icon micro-animations, cursor spotlight. */
export function WhoItsFor() {
  const root = useRef<HTMLElement>(null)
  useReveal(root, { selector: '[data-tile]', stagger: 0.1 })
  useSplitReveal(root, { selector: '[data-wf-title]' })

  useMotion(root, (c) => {
    if (c.reduceMotion || !root.current) return
    const q = gsap.utils.selector(root)
    const panel = q('[data-curtain]')[0] as HTMLElement

    // Section colour transition: the cocoa panel grows to full width as it arrives.
    gsap.fromTo(
      panel,
      { scale: 0.92 },
      {
        scale: 1,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'top 15%', scrub: true },
      },
    )

    if (!c.isDesktop || !c.finePointer) return
    const spot = q('[data-spot]')[0] as HTMLElement
    gsap.set(spot, { xPercent: -50, yPercent: -50, autoAlpha: 0 })
    const xTo = gsap.quickTo(spot, 'x', { duration: 0.8, ease: 'power3.out' })
    const yTo = gsap.quickTo(spot, 'y', { duration: 0.8, ease: 'power3.out' })
    const move = (e: PointerEvent) => {
      const r = panel.getBoundingClientRect()
      xTo(e.clientX - r.left)
      yTo(e.clientY - r.top)
    }
    const enter = (e: PointerEvent) => {
      const r = panel.getBoundingClientRect()
      gsap.set(spot, { x: e.clientX - r.left, y: e.clientY - r.top })
      gsap.to(spot, { autoAlpha: 1, duration: 0.6 })
    }
    const leave = () => gsap.to(spot, { autoAlpha: 0, duration: 0.6 })
    panel.addEventListener('pointermove', move)
    panel.addEventListener('pointerenter', enter)
    panel.addEventListener('pointerleave', leave)
    return () => {
      panel.removeEventListener('pointermove', move)
      panel.removeEventListener('pointerenter', enter)
      panel.removeEventListener('pointerleave', leave)
    }
  })

  return (
    <section ref={root} aria-labelledby="wf-title" className="on-dark relative bg-cream">
      <div data-curtain className="relative overflow-hidden rounded-[32px] bg-cocoa will-change-transform lg:rounded-[56px]">
        <div
          data-spot
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 hidden size-[640px] rounded-full bg-[radial-gradient(closest-side,rgba(201,150,43,0.22),rgba(201,150,43,0.06)_55%,transparent)] lg:block"
        />
        <GoldRings className="pointer-events-none absolute -left-40 -top-40 w-[520px] text-gold/15" />

        <div className="relative mx-auto max-w-[1440px] px-5 py-24 sm:px-8 lg:px-12 lg:py-36">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <Eyebrow tone="dark">{audience.eyebrow}</Eyebrow>
              <h2
                id="wf-title"
                data-wf-title
                className="mt-4 text-[clamp(2.6rem,5.6vw,5.2rem)] font-normal leading-[0.98] text-cream"
              >
                {audience.title}
              </h2>
            </div>
          </div>

          <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:mt-20 lg:grid-cols-4 lg:gap-5">
            {audience.tiles.map((t, i) => (
              <li
                data-tile
                key={t.title}
                className="tile group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-[28px] border border-cream/12 bg-cocoa-deep/35 p-7 backdrop-blur-[2px] transition-colors duration-500 hover:border-gold/50 lg:min-h-[360px] lg:p-8"
              >
                <div className="flex items-start justify-between">
                  <span data-icon={t.icon} className="text-gold">
                    <Icon name={t.icon} className="size-14" strokeWidth={1.2} />
                  </span>
                  <span className="text-xs font-bold tracking-[0.2em] text-cream/50">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                </div>
                <div>
                  <h3 className="text-[1.6rem] font-normal leading-tight text-cream">{t.title}</h3>
                  <p className="mt-3 text-[0.95rem] leading-relaxed text-cream/75">{t.text}</p>
                </div>
                <span
                  aria-hidden
                  className="absolute inset-x-7 bottom-0 h-px origin-left scale-x-0 bg-gold transition-transform duration-700 ease-expo-out group-hover:scale-x-100 lg:inset-x-8"
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
