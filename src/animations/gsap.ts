import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

/** Shared eases — keep the whole site on the same motion language. */
export const EASE = {
  out: 'expo.out',
  inOut: 'power3.inOut',
  soft: 'power2.out',
  sine: 'sine.inOut',
} as const

/** Shared durations (seconds). */
export const DUR = {
  xs: 0.35,
  sm: 0.6,
  md: 0.9,
  lg: 1.2,
  xl: 1.6,
} as const

/** Media conditions used with gsap.matchMedia across the site. */
export const CONDITIONS = {
  isDesktop: '(min-width: 1024px)',
  isMobile: '(max-width: 1023.98px)',
  finePointer: '(hover: hover) and (pointer: fine)',
  reduceMotion: '(prefers-reduced-motion: reduce)',
} as const

export type MotionConditions = { [K in keyof typeof CONDITIONS]: boolean }

/**
 * Stroke drawing for SVG shapes that carry pathLength="1".
 * Uses the SVG *attribute* (not CSS) because CSSPlugin rounds px values,
 * which would make a 1 → 0 dash offset snap instead of draw.
 */
export function hideStrokes(targets: gsap.TweenTarget) {
  gsap.set(targets, { attr: { 'stroke-dasharray': 1, 'stroke-dashoffset': 1 } })
}
/** Spread into a tween to draw strokes in: gsap.to(paths, { ...DRAW, duration: 1 }) */
export const DRAW = { attr: { 'stroke-dashoffset': 0 } } as const

export { gsap, ScrollTrigger, SplitText, useGSAP }
