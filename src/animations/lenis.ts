import type Lenis from 'lenis'
import { CONDITIONS } from './gsap'

let instance: Lenis | null = null

export const getLenis = () => instance
export const setLenis = (l: Lenis | null) => {
  instance = l
}

/** Smooth-scrolls to an in-page anchor (falls back to native scrolling). */
export function scrollToHash(hash: string) {
  const el = document.querySelector<HTMLElement>(hash)
  if (!el) return
  if (instance) instance.scrollTo(el, { duration: 1.4, force: true })
  else el.scrollIntoView({ behavior: matchMedia(CONDITIONS.reduceMotion).matches ? 'auto' : 'smooth' })
  // Move focus for keyboard + screen-reader users without a second jump.
  el.setAttribute('tabindex', '-1')
  el.focus({ preventScroll: true })
  history.replaceState(null, '', hash)
}
