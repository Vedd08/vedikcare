import { useRef } from 'react'
import { gsap, onIntro, useMotion } from '../../animations'
import { assets, site } from '../../content/site'
import { CocoaSwirl, GoldRings, VegMark } from '../svg/Decor'
import { AssetImage } from '../ui/AssetImage'
import { CircularText } from '../ui/CircularText'
import { Eyebrow } from '../ui/Eyebrow'
import { MagneticButton } from '../ui/MagneticButton'

const { hero } = site

/**
 * Element nesting for the sachet (each layer owns its own transforms so tweens never fight):
 *   [data-scroll-sachet]  → pinned scroll hand-off (scale down + move toward next section)
 *     [data-hero-sachet]  → intro entrance
 *       [data-tilt]       → mouse parallax tilt (2D rotate/translate)
 *         [data-bob]      → idle float
 */
export function Hero() {
  const root = useRef<HTMLElement>(null)

  useMotion(root, (c) => {
    if (c.reduceMotion || !root.current) return
    const q = gsap.utils.selector(root)

    // ── Intro (plays as the preloader curtain lifts) ──────────────────────
    const intro = gsap
      .timeline({ paused: true, defaults: { ease: 'expo.out' } })
      .from(q('[data-hero-line]'), { yPercent: 115, duration: 1.3, stagger: 0.12 }, 0.05)
      .from(q('[data-hero-fade]'), { autoAlpha: 0, y: 26, duration: 1.1, stagger: 0.08 }, 0.3)
      .from(q('[data-hero-band]'), { xPercent: 101, duration: 1.4, ease: 'expo.inOut' }, 0)
      .from(q('[data-hero-sachet]'), { autoAlpha: 0, y: 90, rotation: 6, duration: 1.4 }, 0.25)
      .from(q('[data-hero-rings]'), { autoAlpha: 0, scale: 0.8, duration: 1.6 }, 0.3)
      .from(q('[data-hero-badge]'), { scale: 0, rotation: -120, duration: 1.2 }, 0.7)
    const offIntro = onIntro(() => intro.play())

    // ── Idle float + shadow that breathes against it ──────────────────────
    const bob = gsap
      .timeline({ repeat: -1, yoyo: true, defaults: { duration: 2.8, ease: 'sine.inOut' } })
      .to(q('[data-bob]'), { y: -16, rotation: 1.2 }, 0)
      .to(q('[data-shadow]'), { scaleX: 0.8, opacity: 0.6 }, 0)

    // ── Mouse parallax tilt (desktop, fine pointer) ───────────────────────
    let onMove: ((e: PointerEvent) => void) | null = null
    if (c.isDesktop && c.finePointer) {
      const o = { duration: 1, ease: 'power3.out' }
      const tiltR = gsap.quickTo(q('[data-tilt]'), 'rotation', o)
      const tiltX = gsap.quickTo(q('[data-tilt]'), 'x', o)
      const tiltY = gsap.quickTo(q('[data-tilt]'), 'y', o)
      const shX = gsap.quickTo(q('[data-shadow]'), 'x', o)
      const ringX = gsap.quickTo(q('[data-rings-move]'), 'x', { duration: 1.4, ease: 'power3.out' })
      const ringY = gsap.quickTo(q('[data-rings-move]'), 'y', { duration: 1.4, ease: 'power3.out' })
      onMove = (e) => {
        const nx = (e.clientX / innerWidth) * 2 - 1
        const ny = (e.clientY / innerHeight) * 2 - 1
        tiltR(nx * 5)
        tiltX(nx * 22)
        tiltY(ny * 14)
        shX(-nx * 26)
        ringX(-nx * 12)
        ringY(-ny * 10)
      }
      root.current.addEventListener('pointermove', onMove)
    }

    // ── Pinned scroll hand-off (desktop) ─────────────────────────────────
    if (c.isDesktop) {
      const sachet = q('[data-scroll-sachet]')[0] as HTMLElement
      const toCenterX = () => {
        const r = sachet.getBoundingClientRect()
        return innerWidth / 2 - (r.left + r.width / 2)
      }
      // Lands just below the fold, on top of the marquee strip that follows.
      const toBelowFold = () => {
        const r = sachet.getBoundingClientRect()
        return innerHeight + 70 - (r.top + r.height / 2)
      }
      gsap
        .timeline({
          scrollTrigger: {
            trigger: root.current,
            start: 'top top',
            end: '+=80%',
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        })
        .to(sachet, { x: toCenterX, y: toBelowFold, scale: 0.55, ease: 'power1.inOut' }, 0)
        .to(q('[data-hero-copy]'), { y: -60, ease: 'none' }, 0)
        .to(q('[data-band-scroll]'), { xPercent: 100, ease: 'power2.in' }, 0)
        .to(q('[data-badge-wrap]'), { autoAlpha: 0, scale: 0.5, ease: 'power1.in' }, 0)
        .to(q('[data-scroll-cue]'), { autoAlpha: 0, duration: 0.2 }, 0)
    }

    return () => {
      offIntro()
      bob.kill()
      if (onMove) root.current?.removeEventListener('pointermove', onMove)
    }
  }, [], { defer: false })

  return (
    <section
      id="top"
      ref={root}
      aria-labelledby="hero-title"
      className="relative isolate z-10 overflow-x-clip bg-cream lg:h-svh lg:min-h-[700px]"
    >
      {/* Desktop chocolate band (echoes the pack's stripe) */}
      <div data-band-scroll className="absolute inset-y-0 right-0 hidden w-[33%] lg:block">
        <div data-hero-band className="relative h-full w-full overflow-hidden bg-cocoa">
          <span className="absolute inset-y-0 left-7 w-px bg-gold/45" />
          <span className="absolute inset-y-0 left-10 w-px bg-gold/25" />
          <CocoaSwirl className="absolute -right-24 bottom-10 w-[520px] text-gold/20" />
        </div>
      </div>

      <div className="relative mx-auto grid max-w-[1440px] px-5 pb-20 pt-28 sm:px-8 sm:pt-32 lg:h-full lg:grid-cols-12 lg:items-center lg:px-12 lg:pb-0 lg:pt-16">
        {/* Copy */}
        <div data-hero-copy className="relative z-10 lg:col-span-7 xl:col-span-7">
          <div data-hero-fade>
            <Eyebrow>{hero.eyebrow}</Eyebrow>
          </div>
          <h1
            id="hero-title"
            className="mt-6 text-[clamp(3rem,9vw,5.6rem)] font-normal leading-[0.95] text-cocoa-deep lg:text-[clamp(4rem,6.2vw,6.9rem)]"
          >
            {hero.titleLines.map((line, i) => (
              <span key={line} className="line-mask">
                <span data-hero-line className={i === 1 ? 'font-light italic text-cocoa' : ''}>
                  {line}
                </span>
              </span>
            ))}
          </h1>
          <p data-hero-fade className="mt-7 max-w-md text-lg leading-relaxed text-cocoa-soft sm:text-xl">
            {hero.subline}
          </p>
          <div data-hero-fade className="mt-9 grid gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-4">
            <MagneticButton href={hero.primaryCta.href} size="lg" icon className="w-full sm:w-auto">
              {hero.primaryCta.label}
            </MagneticButton>
            <MagneticButton href={hero.secondaryCta.href} variant="outline" size="lg" className="w-full sm:w-auto">
              {hero.secondaryCta.label}
            </MagneticButton>
          </div>
          <ul
            data-hero-fade
            className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-[0.8rem] font-semibold text-cocoa-soft"
          >
            {hero.facts.map((f, i) => (
              <li key={f} className="flex items-center gap-2">
                {i === 0 ? (
                  <VegMark className="size-4" />
                ) : (
                  <span aria-hidden className="size-1.5 rounded-full bg-gold" />
                )}
                {f}
              </li>
            ))}
          </ul>
        </div>

        {/* Sachet stage */}
        <div className="relative mt-16 flex justify-center lg:col-span-5 lg:mt-0 lg:h-full lg:items-center">
          {/* Mobile band */}
          <div className="absolute -right-5 bottom-[-5rem] top-[-2rem] w-[46%] overflow-hidden sm:-right-8 lg:hidden">
            <div data-hero-band className="relative h-full w-full bg-cocoa">
              <span className="absolute inset-y-0 left-4 w-px bg-gold/45" />
            </div>
          </div>

          <div data-scroll-sachet className="relative w-[min(62vw,300px)] will-change-transform lg:w-[clamp(250px,23vw,370px)]">
            <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 w-[165%] -translate-x-1/2 -translate-y-1/2">
              <div data-rings-move>
                <div data-hero-rings>
                  <GoldRings className="w-full animate-spin-slow text-gold" />
                </div>
              </div>
            </div>

            <div data-hero-sachet>
              <div data-tilt>
                <div data-bob>
                  <AssetImage
                    src={assets.sachetFront.src}
                    label={assets.sachetFront.label}
                    ratio={assets.sachetFront.ratio}
                    alt={`${site.product.fullName} — ${site.product.sachetGrams} g single-serve sachet`}
                    priority
                    className="drop-shadow-[0_30px_40px_rgba(43,20,11,0.28)]"
                  />
                </div>
              </div>
            </div>

            <div
              data-shadow
              aria-hidden
              className="absolute -bottom-12 left-[12%] right-[12%] h-8 rounded-[50%] bg-[radial-gradient(closest-side,rgba(43,20,11,0.38),transparent)]"
            />

            <div data-badge-wrap className="absolute -left-[22%] top-[6%] w-[clamp(92px,9vw,138px)]">
              <div data-hero-badge>
                <CircularText text={hero.badge} center={hero.badgeCenter} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scroll cue */}
      <div
        data-scroll-cue
        aria-hidden
        className="absolute bottom-8 left-12 hidden items-center gap-3 text-[0.68rem] font-bold uppercase tracking-[0.3em] text-cocoa-soft lg:flex"
      >
        <span className="relative block h-10 w-px overflow-hidden bg-cocoa/15">
          <span className="absolute inset-x-0 top-0 h-1/2 animate-[scroll-cue_1.8s_ease-in-out_infinite] bg-cocoa" />
        </span>
        {hero.scrollCue}
      </div>
    </section>
  )
}
