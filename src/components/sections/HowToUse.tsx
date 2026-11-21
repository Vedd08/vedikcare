import { Fragment, useRef } from 'react'
import { DRAW, gsap, hideStrokes, ScrollTrigger, useMotion, useReveal, useSplitReveal } from '../../animations'
import { site } from '../../content/site'
import { ConnectorH, ConnectorV, EnjoyArt, PourArt, ShakeArt } from '../svg/HowToArt'
import { Eyebrow } from '../ui/Eyebrow'

const { howTo } = site
const arts = { pour: PourArt, shake: ShakeArt, enjoy: EnjoyArt } as const

/** 3 steps joined by connector paths that draw on scroll; illustrations loop while visible. */
export function HowToUse() {
  const root = useRef<HTMLElement>(null)
  useReveal(root, { selector: '[data-step]', stagger: 0.15 })
  useSplitReveal(root, { selector: '[data-ht-title]' })

  useMotion(root, (c) => {
    if (c.reduceMotion || !root.current) return
    const q = gsap.utils.selector(root)

    // Connectors draw with scroll (each one scrubbed across its own position).
    ;(q('[data-connector]') as HTMLElement[]).forEach((wrap) => {
      const paths = wrap.querySelectorAll('[data-connector-path]')
      hideStrokes(paths)
      gsap.to(paths, {
        ...DRAW,
        ease: 'none',
        stagger: 0.6,
        scrollTrigger: { trigger: wrap, start: 'top 80%', end: 'bottom 45%', scrub: 0.6 },
      })
    })

    // Looping illustrations
    const loops = gsap.timeline({ paused: true })
    const dots = q('[data-powder] circle')
    const bubbles = q('[data-bubbles] circle')
    gsap.set([...dots, ...bubbles], { autoAlpha: 0 })
    // 1 · powder stream falling into the glass
    loops.to(
      dots,
      {
        keyframes: { y: [0, 22, 46], autoAlpha: [0, 1, 0] },
        x: (i: number) => (i % 2 ? -3 : 3),
        duration: 1.1,
        ease: 'none',
        stagger: { each: 0.14, repeat: -1 },
      },
      0,
    )
    // 2 · shaker wiggle
    loops.fromTo(
      q('[data-shaker]'),
      { rotation: -12, svgOrigin: '80 140' },
      { rotation: 12, svgOrigin: '80 140', duration: 0.22, ease: 'sine.inOut', yoyo: true, repeat: -1 },
      0,
    )
    loops.to(q('[data-shake-lines]'), { autoAlpha: 0.2, duration: 0.22, yoyo: true, repeat: -1 }, 0)
    // 3 · glass filling up
    loops.fromTo(
      q('[data-liquid]'),
      { y: 92 },
      { y: 0, duration: 2.2, ease: 'power2.inOut', repeat: -1, repeatDelay: 1, yoyo: true },
      0,
    )
    loops.to(
      bubbles,
      { keyframes: { y: [0, -20, -40], autoAlpha: [0, 1, 0] }, duration: 1.8, stagger: { each: 0.5, repeat: -1 } },
      0,
    )

    ScrollTrigger.create({
      trigger: root.current,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive ? loops.play() : loops.pause()),
    })
  })

  return (
    <section id="how-to-use" ref={root} aria-labelledby="ht-title" className="relative bg-cream py-24 lg:py-36">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="text-center">
          <Eyebrow className="justify-center">{howTo.eyebrow}</Eyebrow>
          <h2
            id="ht-title"
            data-ht-title
            className="mt-4 text-[clamp(2.6rem,6vw,5.4rem)] font-normal leading-[0.98] text-cocoa-deep"
          >
            {howTo.title}
          </h2>
        </div>

        <ol className="mx-auto mt-16 flex max-w-sm flex-col items-center lg:mt-24 lg:grid lg:max-w-none lg:grid-cols-[1fr_minmax(90px,170px)_1fr_minmax(90px,170px)_1fr] lg:items-start">
          {howTo.steps.map((s, i) => {
            const Art = arts[s.art as keyof typeof arts]
            return (
              <Fragment key={s.title}>
                <li data-step className="flex flex-col items-center text-center">
                  <div className="relative grid size-[200px] place-items-center rounded-full bg-sand sm:size-[230px]">
                    <span aria-hidden className="absolute inset-3 rounded-full border border-dashed border-gold/50" />
                    <Art className="relative w-[70%] text-cocoa" />
                  </div>
                  <span className="eyebrow mt-8 text-gold-ink">Step {String(i + 1).padStart(2, '0')}</span>
                  <h3 className="mt-2 text-[2.2rem] font-normal leading-none text-cocoa-deep">{s.title}</h3>
                  <p className="mt-3 max-w-[18rem] text-[0.98rem] leading-relaxed text-cocoa-soft">{s.text}</p>
                </li>
                {i < howTo.steps.length - 1 && (
                  <li aria-hidden data-connector className="py-4 lg:mt-[90px] lg:py-0">
                    <ConnectorH className="hidden w-full lg:block" />
                    <ConnectorV className="h-24 lg:hidden" />
                  </li>
                )}
              </Fragment>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
