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

/** Prepares SVG shapes that use pathLength="1" for a stroke-draw animation. */
export function hideStrokes(targets: gsap.TweenTarget) {
  gsap.set(targets, { strokeDasharray: 1, strokeDashoffset: 1 })
}

export { gsap, ScrollTrigger, SplitText, useGSAP }
