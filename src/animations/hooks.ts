import { useEffect, useState, type RefObject } from 'react'
import { CONDITIONS, DUR, EASE, gsap, ScrollTrigger, SplitText } from './gsap'
import { useMotion } from './useMotion'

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

/** Live `prefers-reduced-motion` value. */
export const useReducedMotion = () => useMediaQuery(CONDITIONS.reduceMotion)

type RevealOptions = { selector?: string; y?: number; stagger?: number; start?: string }

/** Fades + lifts every `[data-reveal]` child of `scope` as it enters the viewport. */
export function useReveal(scope: RefObject<Element | null>, opts: RevealOptions = {}) {
  const { selector = '[data-reveal]', y = 36, stagger = 0.08, start = 'top 88%' } = opts
  useMotion(scope, (c) => {
    if (c.reduceMotion || !scope.current) return
    const els = gsap.utils.toArray<HTMLElement>(selector, scope.current)
    if (!els.length) return
    gsap.set(els, { autoAlpha: 0, y })
    ScrollTrigger.batch(els, {
      start,
      once: true,
      onEnter: (batch) =>
        gsap.to(batch, { autoAlpha: 1, y: 0, duration: DUR.lg, ease: EASE.out, stagger, overwrite: true }),
    })
  })
}

/** Scroll-linked vertical drift. speed 0.1 ≈ moves 10% of its height across the viewport. */
export function useParallax(scope: RefObject<Element | null>, selector = '[data-parallax]') {
  useMotion(scope, (c) => {
    if (c.reduceMotion || !scope.current) return
    gsap.utils.toArray<HTMLElement>(selector, scope.current).forEach((el) => {
      const speed = Number(el.dataset.parallax || 0.15) * (c.isMobile ? 0.5 : 1)
      gsap.fromTo(
        el,
        { yPercent: -speed * 100 },
        {
          yPercent: speed * 100,
          ease: 'none',
          scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
        },
      )
    })
  })
}

type SplitOptions = { selector?: string; type?: 'lines' | 'words' | 'chars'; start?: string; stagger?: number }

/** SplitText masked reveal for headings marked `[data-split]`. Re-splits on resize. */
export function useSplitReveal(scope: RefObject<Element | null>, opts: SplitOptions = {}) {
  const { selector = '[data-split]', type = 'lines', start = 'top 85%', stagger } = opts
  useMotion(scope, (c) => {
    if (c.reduceMotion || !scope.current) return
    const splits = gsap.utils.toArray<HTMLElement>(selector, scope.current).map((el) =>
      SplitText.create(el, {
        type,
        mask: type,
        linesClass: 'split-line',
        wordsClass: 'split-word',
        charsClass: 'split-char',
        autoSplit: true,
        aria: 'auto',
        onSplit: (self) =>
          gsap.from(self[type], {
            yPercent: 110,
            duration: DUR.lg,
            ease: EASE.out,
            stagger: stagger ?? (type === 'chars' ? 0.03 : 0.1),
            scrollTrigger: { trigger: el, start, once: true },
          }),
      }),
    )
    return () => splits.forEach((s) => s.revert())
  })
}

type CountOptions = { start?: string; duration?: number; decimals?: number }

/** Counts each `[data-count]` element up from 0 to its data-count value on enter. */
export function useCountUp(scope: RefObject<Element | null>, opts: CountOptions = {}) {
  const { start = 'top 80%', duration = 1.8 } = opts
  useMotion(scope, (c) => {
    if (!scope.current) return
    gsap.utils.toArray<HTMLElement>('[data-count]', scope.current).forEach((el) => {
      const end = Number(el.dataset.count)
      const decimals = Number(el.dataset.decimals ?? opts.decimals ?? 0)
      if (c.reduceMotion) {
        el.textContent = end.toFixed(decimals)
        return
      }
      const state = { v: 0 }
      el.textContent = (0).toFixed(decimals)
      gsap.to(state, {
        v: end,
        duration,
        ease: 'power3.out',
        onUpdate: () => (el.textContent = state.v.toFixed(decimals)),
        scrollTrigger: { trigger: el, start, once: true },
      })
    })
  })
}

/** Magnetic pull toward the pointer. An optional `[data-magnetic-inner]` child moves further. */
export function useMagnetic(ref: RefObject<HTMLElement | null>, strength = 0.35) {
  useMotion(ref, (c) => {
    const el = ref.current
    if (!el || c.reduceMotion || !c.finePointer || !c.isDesktop) return
    const inner = el.querySelector<HTMLElement>('[data-magnetic-inner]')
    const opts = { duration: 0.6, ease: 'power3.out' }
    const xTo = gsap.quickTo(el, 'x', opts)
    const yTo = gsap.quickTo(el, 'y', opts)
    const ixTo = inner ? gsap.quickTo(inner, 'x', opts) : null
    const iyTo = inner ? gsap.quickTo(inner, 'y', opts) : null
    let rect = el.getBoundingClientRect()

    const enter = () => (rect = el.getBoundingClientRect())
    const move = (e: PointerEvent) => {
      const dx = e.clientX - (rect.left + rect.width / 2)
      const dy = e.clientY - (rect.top + rect.height / 2)
      xTo(dx * strength)
      yTo(dy * strength)
      ixTo?.(dx * strength * 0.45)
      iyTo?.(dy * strength * 0.45)
    }
    const leave = () => {
      xTo(0)
      yTo(0)
      ixTo?.(0)
      iyTo?.(0)
    }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  })
}
