import Lenis from 'lenis'
import { useEffect, type ReactNode } from 'react'
import { CONDITIONS, gsap, ScrollTrigger } from './gsap'

let lenis: Lenis | null = null
export const getLenis = () => lenis

/** Smooth-scrolls to an in-page anchor (falls back to native scrolling). */
export function scrollToHash(hash: string) {
  const el = document.querySelector<HTMLElement>(hash)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { duration: 1.4, force: true })
  else el.scrollIntoView({ behavior: matchMedia(CONDITIONS.reduceMotion).matches ? 'auto' : 'smooth' })
  // Move focus for keyboard + screen-reader users without a second jump.
  el.setAttribute('tabindex', '-1')
  el.focus({ preventScroll: true })
  history.replaceState(null, '', hash)
}

/** Lenis ↔ GSAP ScrollTrigger bridge. Disabled when reduced motion is on. */
export function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    const mq = matchMedia(CONDITIONS.reduceMotion)
    let tick: ((t: number) => void) | null = null

    const start = () => {
      lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, anchors: false })
      lenis.on('scroll', ScrollTrigger.update)
      tick = (t) => lenis?.raf(t * 1000)
      gsap.ticker.add(tick)
      gsap.ticker.lagSmoothing(0)
      if (document.documentElement.classList.contains('is-loading')) lenis.stop()
    }
    const stop = () => {
      if (tick) gsap.ticker.remove(tick)
      lenis?.destroy()
      lenis = null
    }
    const onChange = () => (mq.matches ? stop() : start())

    if (!mq.matches) start()
    mq.addEventListener('change', onChange)

    // Fonts change line heights → re-measure all triggers once they're in.
    document.fonts?.ready.then(() => ScrollTrigger.refresh())

    return () => {
      mq.removeEventListener('change', onChange)
      stop()
    }
  }, [])

  return <>{children}</>
}
