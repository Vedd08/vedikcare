import { useRef } from 'react'
import { gsap, useMotion } from '../../animations'

/**
 * Thin gold line along the top of the viewport that fills as the page is read (homepage).
 * Scrubbed by ScrollTrigger, so it follows Lenis exactly. Hidden with reduced motion.
 */
export function ScrollProgress() {
  const bar = useRef<HTMLDivElement>(null)
  useMotion(bar, (c) => {
    if (!bar.current || c.reduceMotion) return
    gsap.fromTo(
      bar.current,
      { scaleX: 0 },
      { scaleX: 1, ease: 'none', scrollTrigger: { trigger: document.documentElement, start: 0, end: 'max', scrub: true } },
    )
  })
  return (
    <div
      ref={bar}
      aria-hidden="true"
      style={{ transform: 'scaleX(0)' }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[45] h-[3px] origin-left bg-[linear-gradient(90deg,#C9962B,#E3B07A)]"
    />
  )
}
