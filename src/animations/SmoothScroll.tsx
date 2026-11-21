import Lenis from 'lenis'
import { useEffect, type ReactNode } from 'react'
import { CONDITIONS, gsap, ScrollTrigger } from './gsap'
import { getLenis, setLenis } from './lenis'

/** Lenis ↔ GSAP ScrollTrigger bridge. Disabled when reduced motion is on. */
export function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    const mq = matchMedia(CONDITIONS.reduceMotion)
    let tick: ((t: number) => void) | null = null

    const start = () => {
      const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, anchors: false })
      setLenis(lenis)
      lenis.on('scroll', ScrollTrigger.update)
      tick = (t) => lenis.raf(t * 1000)
      gsap.ticker.add(tick)
      gsap.ticker.lagSmoothing(0)
      if (document.documentElement.classList.contains('is-loading')) lenis.stop()
    }
    const stop = () => {
      if (tick) gsap.ticker.remove(tick)
      getLenis()?.destroy()
      setLenis(null)
    }
    const onChange = () => (mq.matches ? stop() : start())

    if (!mq.matches) start()
    mq.addEventListener('change', onChange)

    // Fonts change line heights → re-measure, unless the window "load" refresh
    // (which ScrollTrigger does automatically) is still to come.
    document.fonts?.ready.then(() => {
      if (document.readyState === 'complete') ScrollTrigger.refresh()
    })

    return () => {
      mq.removeEventListener('change', onChange)
      stop()
    }
  }, [])

  return <>{children}</>
}
