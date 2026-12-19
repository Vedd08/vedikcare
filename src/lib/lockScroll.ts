import { getLenis } from '../animations'

/** Lock page scroll (Lenis + native) without the page jumping when the scrollbar disappears. */
export function lockScroll(lock: boolean) {
  const html = document.documentElement
  if (lock) {
    const gap = window.innerWidth - html.clientWidth
    html.style.overflow = 'hidden'
    if (gap > 0) html.style.paddingRight = `${gap}px`
    getLenis()?.stop()
  } else {
    html.style.overflow = ''
    html.style.paddingRight = ''
    getLenis()?.start()
  }
}
