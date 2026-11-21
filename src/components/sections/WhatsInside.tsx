import { useEffect, useRef } from 'react'
import { CONDITIONS, DRAW, gsap, hideStrokes, ScrollTrigger, useMediaQuery, useMotion, useSplitReveal } from '../../animations'
import { site } from '../../content/site'
import { IngredientArt } from '../svg/IngredientArt'
import { LeafLine } from '../svg/Decor'
import { Eyebrow } from '../ui/Eyebrow'

const { inside } = site
// Running card number across all groups (01…12).
const groupOffsets = inside.groups.map((_, gi) =>
  inside.groups.slice(0, gi).reduce((sum, g) => sum + g.items.length, 0),
)
const PINNED = `${CONDITIONS.isDesktop} and (prefers-reduced-motion: no-preference)`

/**
 * Desktop: pinned section, vertical scroll drives a horizontal track of ingredient cards;
 * each illustration line-draws as its card enters.
 * Mobile / reduced motion: native swipe carousel with scroll-snap.
 */
export function WhatsInside() {
  const root = useRef<HTMLElement>(null)
  const pinned = useMediaQuery(PINNED)
  useSplitReveal(root, { selector: '[data-wi-title]' })

  useMotion(
    root,
    (c) => {
      if (c.reduceMotion || !c.isDesktop || !root.current) return
      const q = gsap.utils.selector(root)
      const track = q('[data-wi-track]')[0] as HTMLElement
      const distance = () => track.scrollWidth - innerWidth

      const scrollTween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: q('[data-wi-pin]')[0],
          start: 'top top',
          end: () => '+=' + distance(),
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      })
      gsap.fromTo(
        q('[data-wi-progress]'),
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: q('[data-wi-pin]')[0],
            start: 'top top',
            end: () => '+=' + distance(),
            scrub: true,
            invalidateOnRefresh: true,
          },
        },
      )

      ;(q('[data-wi-card]') as HTMLElement[]).forEach((card, i) => {
        const strokes = card.querySelectorAll('svg [pathLength]')
        hideStrokes(strokes)
        // Cards already on screen when the pin starts reveal on vertical scroll;
        // the rest reveal as the horizontal track brings them in.
        const visibleAtStart = card.offsetLeft + card.offsetWidth * 0.3 < innerWidth
        const trigger: ScrollTrigger.Vars = visibleAtStart
          ? { trigger: q('[data-wi-pin]')[0], start: 'top 45%', once: true }
          : { trigger: card, containerAnimation: scrollTween, start: 'left 88%', once: true }
        const delay = visibleAtStart ? i * 0.12 : 0
        gsap.to(strokes, { ...DRAW, duration: 1.6, stagger: 0.07, delay, ease: 'power2.inOut', scrollTrigger: trigger })
        gsap.from(card.querySelectorAll('[data-wi-text]'), {
          autoAlpha: 0,
          y: 18,
          duration: 1,
          stagger: 0.08,
          delay,
          ease: 'expo.out',
          scrollTrigger: { ...trigger },
        })
      })
    },
    [pinned],
  )

  // Carousel mode: draw each illustration when its card is actually visible.
  useEffect(() => {
    if (pinned || !root.current || matchMedia(CONDITIONS.reduceMotion).matches) return
    const cards = root.current.querySelectorAll<HTMLElement>('[data-wi-card]')
    cards.forEach((c) => hideStrokes(c.querySelectorAll('svg [pathLength]')))
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          io.unobserve(e.target)
          gsap.to(e.target.querySelectorAll('svg [pathLength]'), { ...DRAW, duration: 1.4, stagger: 0.06, ease: 'power2.inOut' })
        }),
      { threshold: 0.55 },
    )
    cards.forEach((c) => io.observe(c))
    return () => {
      io.disconnect()
      cards.forEach((c) => gsap.set(c.querySelectorAll('svg [pathLength]'), { attr: { 'stroke-dashoffset': 0 } }))
    }
  }, [pinned])

  // Layout mode changed after mount (resize across breakpoint / motion setting) → re-measure.
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    ScrollTrigger.refresh()
  }, [pinned])

  return (
    <section id="ingredients" ref={root} aria-labelledby="wi-title" className="relative overflow-x-clip bg-sand">
      <div data-wi-pin className={`relative flex flex-col py-20 ${pinned ? 'h-svh min-h-[720px] justify-center py-0' : 'lg:py-28'}`}>
        <LeafLine className="pointer-events-none absolute -right-6 top-10 w-48 rotate-12 text-gold/40" />

        <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-5 sm:px-8 lg:grid-cols-12 lg:items-end lg:px-12">
          <div className="lg:col-span-7">
            <Eyebrow>{inside.eyebrow}</Eyebrow>
            <h2
              id="wi-title"
              data-wi-title
              className="mt-4 text-[clamp(2.4rem,4.8vw,4.4rem)] font-normal leading-[1] text-cocoa-deep"
            >
              {inside.title}
            </h2>
          </div>
          <div className="lg:col-span-4 lg:col-start-9">
            <p className="text-base leading-relaxed text-cocoa-soft lg:text-lg">{inside.intro}</p>
            <div className="mt-5 flex items-center gap-4 text-[0.7rem] font-bold uppercase tracking-[0.24em] text-cocoa-soft">
              <span>{pinned ? inside.hint : 'Swipe'}</span>
              <span className="relative h-px flex-1 bg-cocoa/15">
                <span data-wi-progress className="absolute inset-0 origin-left bg-cocoa" style={pinned ? undefined : { transform: 'none' }} />
              </span>
            </div>
          </div>
        </div>

        <div
          className={
            pinned
              ? 'mt-12'
              : 'no-scrollbar mt-10 snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-px-5 sm:scroll-px-8'
          }
          tabIndex={pinned ? undefined : 0}
          role={pinned ? undefined : 'region'}
          aria-label={pinned ? undefined : 'Ingredients carousel, scroll horizontally'}
        >
          <ol
            data-wi-track
            className="flex w-max gap-4 px-5 sm:gap-5 sm:px-8 lg:gap-6 lg:px-12"
            style={pinned ? { paddingRight: '12vw' } : undefined}
          >
            {inside.groups.map((g, gi) => (
              <li key={g.id} className="contents">
                {/* Group intro card */}
                <div
                  data-wi-card
                  className="relative flex h-[400px] w-[78vw] max-w-[360px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-[28px] bg-cocoa p-8 text-cream lg:h-[440px] lg:w-[360px]"
                >
                  <span aria-hidden className="absolute inset-y-0 right-8 w-px bg-gold/40" />
                  <span aria-hidden className="absolute inset-y-0 right-11 w-px bg-gold/20" />
                  <span data-wi-text className="eyebrow text-gold">
                    {String(gi + 1).padStart(2, '0')} / {String(inside.groups.length).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 data-wi-text className="text-[2.3rem] font-normal leading-[1.02] text-cream">
                      {g.title}
                    </h3>
                    <p data-wi-text className="mt-4 max-w-[16rem] text-[0.95rem] leading-relaxed text-cream/80">
                      {g.line}
                    </p>
                  </div>
                </div>

                <ul className="contents">
                  {g.items.map((it, ii) => {
                    const n = groupOffsets[gi] + ii + 1
                    return (
                      <li
                        key={it.name}
                        data-wi-card
                        className="group flex h-[400px] w-[72vw] max-w-[300px] shrink-0 snap-start flex-col rounded-[28px] border border-cocoa/10 bg-warm p-7 lg:h-[440px] lg:w-[300px]"
                      >
                        <div className="flex items-center justify-between text-[0.68rem] font-bold uppercase tracking-[0.2em] text-cocoa-soft">
                          <span>{String(n).padStart(2, '0')}</span>
                          <span className="rounded-full border border-cocoa/15 px-3 py-1 normal-case tracking-normal">
                            {g.title}
                          </span>
                        </div>
                        <div className="grid flex-1 place-items-center">
                          <IngredientArt
                            name={it.art}
                            className="w-[58%] text-cocoa transition-transform duration-700 ease-expo-out group-hover:-rotate-3 group-hover:scale-105"
                          />
                        </div>
                        <h4 data-wi-text className="font-display text-[1.45rem] leading-tight text-cocoa-deep">
                          {it.name}
                        </h4>
                        <p data-wi-text className="mt-2 text-[0.9rem] leading-relaxed text-cocoa-soft">
                          {it.text}
                        </p>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
