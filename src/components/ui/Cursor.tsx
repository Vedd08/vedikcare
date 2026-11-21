import { useRef } from 'react'
import { gsap, useMotion } from '../../animations'

const INTERACTIVE = 'a, button, [role="button"], input, label, [data-cursor]'

/** Desktop-only cursor dot that grows over interactive elements. Native cursor stays. */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null)

  useMotion(ref, (c) => {
    const el = ref.current
    if (!el || !c.finePointer || !c.isDesktop || c.reduceMotion) return
    gsap.set(el, { xPercent: -50, yPercent: -50, autoAlpha: 0 })
    const xTo = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' })
    let visible = false
    let big = false

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (!visible) {
        visible = true
        gsap.set(el, { x: e.clientX, y: e.clientY })
        gsap.to(el, { autoAlpha: 1, duration: 0.3 })
      }
      xTo(e.clientX)
      yTo(e.clientY)
      const hit = !!(e.target as Element | null)?.closest?.(INTERACTIVE)
      if (hit !== big) {
        big = hit
        gsap.to(el, { scale: hit ? 5.5 : 1, duration: 0.5, ease: 'expo.out' })
      }
    }
    const leave = () => {
      visible = false
      gsap.to(el, { autoAlpha: 0, duration: 0.3 })
    }
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  })

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[90] hidden size-2.5 rounded-full bg-cream opacity-0 mix-blend-difference lg:block"
    />
  )
}
