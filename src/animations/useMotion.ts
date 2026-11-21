import type { RefObject } from 'react'
import { CONDITIONS, gsap, useGSAP, type MotionConditions } from './gsap'

type Setup = (c: MotionConditions) => void | (() => void)

/**
 * The base of every animation hook: useGSAP (auto cleanup) + gsap.matchMedia,
 * so setup re-runs when the viewport crosses a breakpoint or the user toggles
 * reduced motion, and everything is reverted on unmount.
 */
export function useMotion(scope: RefObject<Element | null>, setup: Setup, dependencies: unknown[] = []) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(
        CONDITIONS,
        (ctx) => setup(ctx.conditions as MotionConditions),
        scope.current ?? undefined,
      )
      return () => mm.revert()
    },
    { scope, dependencies },
  )
}
