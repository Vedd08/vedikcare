import { useRef } from 'react'
import { gsap, ScrollTrigger, useMotion } from '../../animations'
import { site } from '../../content/site'

const items = [...site.marquee, ...site.marquee]

function Row() {
  return (
    <div className="flex shrink-0 items-center">
      {items.map((t, i) => (
        <span key={i} className="flex items-center">
          <span className="whitespace-nowrap px-6 font-display text-[clamp(1.75rem,3.8vw,3.5rem)] font-normal tracking-tight text-cream sm:px-9">
            {t}
          </span>
          <span className="text-[clamp(1rem,1.8vw,1.6rem)] text-gold">✦</span>
        </span>
      ))}
    </div>
  )
}

/**
 * Infinite ticker. Slows on hover; flips direction and speeds up with scroll velocity.
 * Static, wrapped list when reduced motion is on.
 */
export function Marquee() {
  const root = useRef<HTMLElement>(null)

  useMotion(root, (c) => {
    const track = root.current?.querySelector<HTMLElement>('[data-track]')
    if (!track || c.reduceMotion) return

    const setX = gsap.quickSetter(track, 'x', 'px') as (v: number) => void
    const base = c.isMobile ? 45 : 80 // px per second
    let width = track.scrollWidth / 2
    let x = 0
    let dir = -1
    let hover = 1
    let hoverTarget = 1
    let boost = 0

    const tick = (_t: number, dt: number) => {
      hover += (hoverTarget - hover) * 0.08
      boost *= 0.93
      x += dir * (base * hover + boost) * (dt / 1000)
      x = gsap.utils.wrap(-width, 0, x)
      setX(x)
    }

    const st = ScrollTrigger.create({
      trigger: root.current,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive ? gsap.ticker.add(tick) : gsap.ticker.remove(tick)),
      onUpdate: (self) => {
        dir = self.direction === 1 ? -1 : 1
        boost = Math.min(Math.abs(self.getVelocity()) * 0.3, 1100)
      },
      onRefresh: () => (width = track.scrollWidth / 2),
    })
    if (st.isActive) gsap.ticker.add(tick)

    const enter = () => (hoverTarget = 0.25)
    const leave = () => (hoverTarget = 1)
    root.current!.addEventListener('pointerenter', enter)
    root.current!.addEventListener('pointerleave', leave)
    return () => {
      gsap.ticker.remove(tick)
      root.current?.removeEventListener('pointerenter', enter)
      root.current?.removeEventListener('pointerleave', leave)
    }
  })

  return (
    <section ref={root} aria-label="Product promises" className="relative z-0 overflow-x-clip bg-cream py-14 lg:py-20">
      <p className="sr-only">{site.marquee.join(', ')}</p>
      <div className="-mx-[5vw] -rotate-2 bg-cocoa py-5 shadow-[0_30px_60px_-30px_rgba(43,20,11,0.6)] lg:py-7" aria-hidden>
        <div className="border-y border-gold/30 py-3">
          {/* Animated track (two identical rows for a seamless loop) */}
          <div data-track className="flex w-max motion-reduce:hidden">
            <Row />
            <Row />
          </div>
          {/* Reduced-motion: static list */}
          <div className="hidden flex-wrap justify-center gap-y-2 motion-reduce:flex">
            {site.marquee.map((t) => (
              <span key={t} className="flex items-center">
                <span className="px-4 font-display text-2xl text-cream">{t}</span>
                <span className="text-gold">✦</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
