import type { RefObject } from 'react'
import { gsap } from './gsap'
import { useMotion } from './useMotion'

/**
 * Scroll-linked depth. Every `[data-parallax="N"]` inside `scope` travels from +N px to −N px
 * while the section crosses the viewport (scrubbed, so scrolling up rewinds it).
 * Optional on the same element:
 *   data-parallax-rotate="D"   rotates −D° → +D° over the same distance
 *   data-parallax-scale="S"    scales 1 → S
 *   data-parallax-fade         fades 1 → 0.15 (used for the hero copy as it leaves)
 *   data-parallax-from="top"   runs from "section top at viewport top" (things already on
 *                              screen at load, like the hero) instead of from when the section enters
 * Never put it on an element that also has data-reveal or a React-controlled transform:
 * wrap that element instead. Half the travel on mobile; nothing with reduced motion.
 */
export function useParallax(scope: RefObject<HTMLElement | null>) {
  useMotion(scope, (c) => {
    const root = scope.current
    if (!root || c.reduceMotion) return
    root.querySelectorAll<HTMLElement>('[data-parallax]').forEach((el) => {
      const travel = (Number(el.dataset.parallax) || 0) * (c.isMobile ? 0.5 : 1)
      const rotate = Number(el.dataset.parallaxRotate) || 0
      const scale = Number(el.dataset.parallaxScale) || 1
      const fade = el.dataset.parallaxFade !== undefined
      const fromTop = el.dataset.parallaxFrom === 'top'
      gsap.fromTo(
        el,
        { y: fromTop ? 0 : travel, rotation: fromTop ? 0 : -rotate, scale: 1, opacity: 1 },
        {
          y: -travel,
          rotation: rotate,
          scale,
          opacity: fade ? 0.15 : 1,
          ease: 'none',
          scrollTrigger: { trigger: root, start: fromTop ? 'top top' : 'top bottom', end: 'bottom top', scrub: true },
        },
      )
    })
  })
}

/**
 * Cards that lean toward the cursor (fine pointers only): ±`max`° tilt, a 6px lift and a soft
 * light that follows the pointer (`--mx` / `--my`, drawn by `.is-tilting::after` in index.css).
 * Replaces the CSS hover lift while active; touch screens and reduced motion keep the CSS one.
 */
export function useTilt(scope: RefObject<HTMLElement | null>, selector = '[data-tilt]', max = 5) {
  useMotion(scope, (c) => {
    const root = scope.current
    if (!root || c.reduceMotion || !c.finePointer) return
    const offs: (() => void)[] = []
    root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      el.classList.add('is-tilting')
      gsap.set(el, { transformPerspective: 900 })
      const opts = { duration: 0.6, ease: 'power3.out' }
      const rx = gsap.quickTo(el, 'rotationX', opts)
      const ry = gsap.quickTo(el, 'rotationY', opts)
      const y = gsap.quickTo(el, 'y', opts)
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width
        const py = (e.clientY - r.top) / r.height
        ry((px - 0.5) * 2 * max)
        rx((0.5 - py) * 2 * max)
        el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`)
        el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`)
      }
      const enter = () => y(-6)
      const leave = () => {
        rx(0)
        ry(0)
        y(0)
      }
      el.addEventListener('pointerenter', enter)
      el.addEventListener('pointermove', move)
      el.addEventListener('pointerleave', leave)
      offs.push(() => {
        el.removeEventListener('pointerenter', enter)
        el.removeEventListener('pointermove', move)
        el.removeEventListener('pointerleave', leave)
        el.classList.remove('is-tilting')
      })
    })
    return () => offs.forEach((off) => off())
  })
}

/**
 * Gold lines that draw as their row passes the middle of the viewport (scrubbed):
 * every `[data-draw]` inside `scope` scales 0 → 1 on X (transform-origin left, set in CSS).
 */
export function useDrawLines(scope: RefObject<HTMLElement | null>) {
  useMotion(scope, (c) => {
    const root = scope.current
    if (!root || c.reduceMotion) return
    root.querySelectorAll<HTMLElement>('[data-draw]').forEach((line) => {
      gsap.fromTo(
        line,
        { scaleX: 0 },
        { scaleX: 1, ease: 'none', scrollTrigger: { trigger: line.parentElement ?? line, start: 'top 70%', end: 'bottom 45%', scrub: true } },
      )
    })
  })
}

