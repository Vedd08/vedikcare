import { useLayoutEffect, useRef, type RefObject } from 'react'
import { ScrollTrigger } from './gsap'
import { useMotion } from './useMotion'

/**
 * The shared reveal system. Adds `.is-in` to the section once ~18% of it is
 * visible (plays once). CSS in index.css does the rest:
 *   [data-reveal="up|left|right"] fade 28px / ±36px, 0.9s expo.out, `--d` delay
 *   .mask-line > span            masked line-rise
 *   .swoosh path                  gold swoosh draw
 * With reduced motion the class is applied immediately (and CSS disables transitions).
 */
export function useSectionReveal(scope: RefObject<HTMLElement | null>, onEnter?: (reduce: boolean) => void) {
  const cb = useRef(onEnter)
  useLayoutEffect(() => {
    cb.current = onEnter
  })
  useMotion(scope, (c) => {
    const el = scope.current
    if (!el) return
    const enter = () => {
      if (el.classList.contains('is-in')) return
      el.classList.add('is-in')
      // Run outside the GSAP context: ScrollTrigger callbacks are context-aware, so
      // tweens created synchronously here would be reverted (e.g. counts reset to 0)
      // whenever matchMedia re-runs on resize — and the reveal only plays once.
      const reduce = c.reduceMotion
      Promise.resolve().then(() => cb.current?.(reduce))
    }
    if (c.reduceMotion) {
      enter()
      return
    }
    ScrollTrigger.create({
      trigger: el,
      start: () => `top+=${Math.round(Math.min(el.offsetHeight, innerHeight) * 0.18)} bottom`,
      once: true,
      onEnter: enter,
    })
  })
}
