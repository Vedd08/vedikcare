import { useEffect, useState, useSyncExternalStore } from 'react'
import { CONDITIONS, gsap } from './gsap'

/** Live media-query match for components that need to branch in JSX. */
export function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const mq = matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

/* ── First-paint gate ──────────────────────────────────────────────────────
 * Non-critical images get their src only after the first frame has painted, so
 * the bytes before first paint are just HTML, CSS, JS, fonts and the LCP image.
 */
let painted = false
const paintSubs = new Set<() => void>()
/** Called once from App after the first commit. */
export function markFirstPaintSoon() {
  if (painted) return
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      painted = true
      paintSubs.forEach((cb) => cb())
      paintSubs.clear()
    }),
  )
}
const subscribePaint = (cb: () => void) => {
  if (painted) return () => {}
  paintSubs.add(cb)
  return () => paintSubs.delete(cb)
}
/** False on the first render(s), true once the first frame has painted. */
export const useAfterFirstPaint = () => useSyncExternalStore(subscribePaint, () => painted, () => false)

/** Live `prefers-reduced-motion` value. */
export const useReducedMotion = () => useMediaQuery(CONDITIONS.reduceMotion)

/** Mobile layout (< 768px). */
export const useIsMobile = () => useMediaQuery(CONDITIONS.isMobile)

type CountOptions = { delay?: number; duration?: number; reduce?: boolean }

/**
 * Counts an element's text from 0 to `to` with a cubic ease-out (as the design's
 * count-ups). Writes textContent directly — no React re-renders. Returns the tween.
 */
export function countUp(el: Element, to: number, { delay = 0.3, duration = 1.3, reduce = false }: CountOptions = {}) {
  if (reduce) {
    el.textContent = String(to)
    return null
  }
  const state = { v: 0 }
  el.textContent = '0'
  return gsap.to(state, {
    v: to,
    delay,
    duration,
    ease: 'power3.out',
    onUpdate: () => {
      el.textContent = String(Math.round(state.v))
    },
  })
}
