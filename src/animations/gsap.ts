import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger, useGSAP)

// Dev only: lets the browser tests count live ScrollTriggers (stripped from production builds).
if (import.meta.env.DEV) (window as unknown as { __ScrollTrigger: typeof ScrollTrigger }).__ScrollTrigger = ScrollTrigger

/** Shared eases — the whole site speaks one motion language (DESIGN_SPEC.md §3). */
export const EASE = {
  /** cubic-bezier(.19,1,.22,1) */
  out: 'expo.out',
  inOut: 'power3.inOut',
} as const

/** Media conditions used with gsap.matchMedia across the site. */
export const CONDITIONS = {
  isDesktop: '(min-width: 768px)',
  isMobile: '(max-width: 767.98px)',
  finePointer: '(hover: hover) and (pointer: fine)',
  reduceMotion: '(prefers-reduced-motion: reduce)',
} as const

export type MotionConditions = { [K in keyof typeof CONDITIONS]: boolean }

export const prefersReducedMotion = () => matchMedia(CONDITIONS.reduceMotion).matches

export { gsap, ScrollTrigger, useGSAP }
