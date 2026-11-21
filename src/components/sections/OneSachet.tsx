import { useRef } from 'react'
import { DRAW, gsap, hideStrokes, useMotion, useReveal } from '../../animations'
import { assets, site } from '../../content/site'
import { Icon } from '../svg/Icons'
import { AssetImage } from '../ui/AssetImage'
import { Eyebrow } from '../ui/Eyebrow'

const { oneSachet: os, benefits } = site

function Usp({ i, side }: { i: number; side: 'left' | 'right' }) {
  const u = os.usps[i]
  return (
    <li
      data-usp
      data-side={side}
      className={`relative flex items-start gap-4 lg:max-w-[320px] ${side === 'left' ? 'lg:ml-auto lg:flex-row-reverse lg:text-right' : ''}`}
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-full border border-gold/50 bg-warm text-cocoa">
        <Icon name={u.icon} className="size-8" />
      </span>
      <span className="pt-1">
        <span className="block font-display text-[1.35rem] leading-tight text-cocoa-deep">{u.title}</span>
        <span className="mt-1.5 block text-[0.92rem] leading-relaxed text-cocoa-soft">{u.text}</span>
      </span>
      {/* connector toward the sachet (desktop) */}
      <span
        data-connector
        aria-hidden
        className={`absolute top-7 hidden h-px w-[clamp(24px,4vw,72px)] bg-gold lg:block ${
          side === 'left' ? '-right-[clamp(36px,5vw,88px)] origin-left' : '-left-[clamp(36px,5vw,88px)] origin-right'
        }`}
      />
    </li>
  )
}

/**
 * Pinned (desktop): sachet stays centred while the 5 sachet USPs appear around it,
 * each icon drawing itself. Mobile: simple stacked reveal, no pin.
 */
export function OneSachet() {
  const root = useRef<HTMLElement>(null)
  useReveal(root, { selector: '[data-benefit]' })

  useMotion(root, (c) => {
    if (c.reduceMotion || !root.current) return
    const q = gsap.utils.selector(root)
    const usps = q('[data-usp]') as HTMLElement[]

    // Title lines rise in as the section arrives
    gsap.from(q('[data-os-line]'), {
      yPercent: 115,
      duration: 1.3,
      stagger: 0.12,
      ease: 'expo.out',
      scrollTrigger: { trigger: q('[data-os-title]')[0], start: 'top 85%', once: true },
    })

    if (c.isDesktop) {
      // Hand-off: picks up where the hero sachet left off (scale ≈ 0.55)
      gsap.fromTo(
        q('[data-os-sachet]'),
        { scale: 0.55, yPercent: -30 },
        {
          scale: 1,
          yPercent: 0,
          ease: 'power2.out',
          scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'top top', scrub: 0.6 },
        },
      )

      usps.forEach((el) => hideStrokes(el.querySelectorAll('svg [pathLength]')))
      gsap.set(usps, { autoAlpha: 0, x: (_i, el: HTMLElement) => (el.dataset.side === 'left' ? -40 : 40) })
      gsap.set(q('[data-connector], [data-os-progress]'), { scaleX: 0 })
      hideStrokes(q('[data-os-ring]'))

      const tl = gsap.timeline({
        defaults: { ease: 'power2.out' },
        scrollTrigger: {
          trigger: q('[data-os-stage]')[0],
          start: 'top top',
          end: () => '+=' + innerHeight * 2.2,
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      })
      tl.to(q('[data-os-ring]'), { ...DRAW, duration: usps.length, ease: 'none' }, 0)
      tl.fromTo(q('[data-os-tilt]'), { rotation: -4 }, { rotation: 4, duration: usps.length, ease: 'none' }, 0)
      usps.forEach((el, i) => {
        const at = i * 0.9
        tl.to(el, { autoAlpha: 1, x: 0, duration: 0.6 }, at)
          .to(el.querySelectorAll('svg [pathLength]'), { ...DRAW, duration: 0.7, stagger: 0.08 }, at + 0.1)
          .to(el.querySelector('[data-connector]'), { scaleX: 1, duration: 0.5 }, at + 0.25)
          .to(q('[data-os-count]'), { yPercent: (-100 / usps.length) * i, duration: 0.3 }, at)
          .to(q('[data-os-progress]'), { scaleX: (i + 1) / usps.length, duration: 0.5 }, at)
      })
      tl.to({}, { duration: 0.8 }) // hold before unpinning
    } else {
      usps.forEach((el) => {
        const strokes = el.querySelectorAll('svg [pathLength]')
        hideStrokes(strokes)
        gsap.from(el, {
          autoAlpha: 0,
          y: 30,
          duration: 1,
          ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        })
        gsap.to(strokes, {
          ...DRAW,
          duration: 1.2,
          stagger: 0.1,
          ease: 'power2.inOut',
          scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        })
      })
    }
  })

  const left = [0, 1, 2]
  const right = [3, 4]

  return (
    <section id="benefits" ref={root} aria-labelledby="os-title" className="relative bg-cream">
      <div data-os-stage className="relative flex flex-col justify-center pt-10 lg:h-svh lg:min-h-[720px] lg:pt-20">
        <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div data-os-title className="text-center">
            <Eyebrow className="justify-center">{os.eyebrow}</Eyebrow>
            <h2
              id="os-title"
              className="mt-4 text-[clamp(2.6rem,6vw,5.4rem)] font-normal leading-[0.95] text-cocoa-deep"
            >
              {os.title.map((t, i) => (
                <span key={t} className="line-mask">
                  <span data-os-line className={i === 1 ? 'font-light italic text-cocoa' : ''}>
                    {t}
                  </span>
                </span>
              ))}
            </h2>
          </div>

          <div className="mt-12 grid items-start gap-x-8 gap-y-9 sm:grid-cols-2 lg:mt-10 lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-[clamp(48px,7vw,120px)]">
            {/* Sachet */}
            <div className="relative order-first mx-auto mb-4 w-[min(56vw,260px)] sm:col-span-2 lg:order-none lg:col-span-1 lg:col-start-2 lg:mb-0 lg:w-[clamp(200px,17vw,280px)]">
              <svg
                viewBox="0 0 200 200"
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-1/2 -z-10 w-[175%] -translate-x-1/2 -translate-y-1/2 -rotate-90 text-gold"
              >
                <circle cx="100" cy="100" r="98" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="0.6" />
                <circle data-os-ring cx="100" cy="100" r="98" fill="none" stroke="currentColor" strokeWidth="0.8" pathLength={1} />
              </svg>
              <div data-os-sachet>
                <div data-os-tilt>
                  <AssetImage
                    src={assets.sachetFront.src}
                    label={assets.sachetFront.label}
                    ratio={assets.sachetFront.ratio}
                    alt={`${site.product.fullName} sachet, ${site.product.sachetGrams} g`}
                    className="drop-shadow-[0_30px_40px_rgba(43,20,11,0.25)]"
                  />
                </div>
              </div>
            </div>

            <ul role="list" className="contents lg:col-start-1 lg:row-start-1 lg:grid lg:gap-12">
              {left.map((i) => (
                <Usp key={i} i={i} side="left" />
              ))}
            </ul>
            <div className="contents lg:col-start-3 lg:row-start-1 lg:block">
              <ul role="list" className="contents lg:grid lg:gap-12">
                {right.map((i) => (
                  <Usp key={i} i={i} side="right" />
                ))}
              </ul>
              <p className="mt-10 hidden font-display text-lg italic text-cocoa-soft lg:block">{os.note}</p>
            </div>
          </div>

          {/* Progress counter (desktop) */}
          <div aria-hidden className="mx-auto mt-10 hidden w-56 items-center gap-4 text-xs font-bold tracking-[0.2em] text-cocoa-soft motion-reduce:hidden lg:flex">
            <span className="line-mask mb-0 h-[1.2em] pb-0">
              <span data-os-count className="block">
                {os.usps.map((_, i) => (
                  <span key={i} className="block h-[1.2em] leading-[1.2em]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                ))}
              </span>
            </span>
            <span className="relative h-px flex-1 bg-cocoa/15">
              <span data-os-progress className="absolute inset-0 origin-left bg-gold" />
            </span>
            <span>{String(os.usps.length).padStart(2, '0')}</span>
          </div>
        </div>
      </div>

      {/* Benefits from the box */}
      <div className="mx-auto max-w-[1440px] px-5 pb-24 pt-20 sm:px-8 lg:px-12 lg:pb-32 lg:pt-16">
        <div className="grid gap-10 border-t border-cocoa/10 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:items-center">
          <div data-benefit>
            <Eyebrow>{benefits.eyebrow}</Eyebrow>
            <h3 className="mt-3 text-4xl font-normal text-cocoa-deep">{benefits.title}</h3>
          </div>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
            {benefits.items.map((b) => (
              <li data-benefit key={b.label} className="group flex flex-col items-start gap-4">
                <span className="grid size-16 place-items-center rounded-2xl bg-sand text-cocoa transition-transform duration-500 ease-expo-out group-hover:-translate-y-1">
                  <Icon name={b.icon} className="size-9" />
                </span>
                <span className="font-display text-xl leading-tight text-cocoa-deep">{b.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
