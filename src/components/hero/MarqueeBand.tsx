import { useRef } from 'react'
import { gsap, ScrollTrigger, useMotion } from '../../animations'
import { site } from '../../content/site'

// Each half holds the line twice so the loop never shows a gap on wide screens.
const once = site.marquee.join(' • ') + ' •'
const line = `${once} ${once}`

/**
 * Brown brand band with the gold curved top line (from the catalogue), under the hero.
 * The text loops (28 s) and reacts to scrolling: it speeds up (up to 6×) and leans into the
 * scroll, then eases back. Paused off-screen; static with reduced motion.
 */
export function MarqueeBand() {
  const band = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)

  useMotion(band, (c) => {
    const el = track.current
    if (!el || c.reduceMotion) return
    const loop = gsap.to(el, { xPercent: -50, duration: 28, ease: 'none', repeat: -1 })
    const skewTo = gsap.quickTo(el, 'skewX', { duration: 0.5, ease: 'power3.out' })
    let target = 1
    let dir = 1 // last scroll direction: the text leans against it
    const st = ScrollTrigger.create({
      trigger: band.current,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive ? loop.resume() : loop.pause()),
      onUpdate: (self) => {
        const v = self.getVelocity() // px/s, + when scrolling down
        target = Math.max(target, 1 + Math.min(Math.abs(v) / 250, 5))
        if (v) dir = v > 0 ? 1 : -1
      },
    })
    if (!st.isActive) loop.pause()
    // Ease the speed toward the target and the target back to 1; the lean follows the boost.
    const tick = () => {
      target += (1 - target) * 0.08
      const ts = loop.timeScale()
      loop.timeScale(ts + (target - ts) * 0.15)
      skewTo(-dir * Math.min(10, (target - 1) * 3))
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  })

  return (
    <div ref={band} className="relative z-[3] -mt-3.5 h-[78px]">
      <svg aria-hidden="true" width="100%" height="24" viewBox="0 0 1440 24" preserveAspectRatio="none" className="block">
        <path d="M0 24 Q 720 -8 1440 24 Z" fill="#4A2416" />
        <path d="M0 22 Q 720 -10 1440 22" fill="none" stroke="#C9962B" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex h-[54px] items-center overflow-hidden bg-brown">
        <div ref={track} className="flex whitespace-nowrap text-sm font-bold tracking-[.14em] text-[#F0DEBE] will-change-transform">
          <span className="pr-12">{line}</span>
          <span className="pr-12" aria-hidden="true">
            {line}
          </span>
        </div>
      </div>
    </div>
  )
}
