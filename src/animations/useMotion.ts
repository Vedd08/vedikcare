import type { RefObject } from 'react'
import { CONDITIONS, gsap, useGSAP, type MotionConditions } from './gsap'

type Setup = (c: MotionConditions) => void | (() => void)
type Options = {
  /**
   * Defer setup to its own task after first paint (default true). Keeps start-up
   * main-thread work short (better LCP/TBT); above-the-fold motion passes false.
   * Deferred setups run one per task, in mount order, so ScrollTriggers are still
   * created top-to-bottom and pin spacing stays correct.
   */
  defer?: boolean
}

const queue: (() => void)[] = []
let pumping = false
function pump() {
  if (!queue.length) {
    pumping = false
    return
  }
  pumping = true
  setTimeout(() => {
    queue.shift()?.()
    pump()
  }, 0)
}
function schedule(fn: () => void) {
  queue.push(fn)
  if (!pumping) requestAnimationFrame(pump)
}

/**
 * Runs `cb` after every motion setup queued so far (e.g. restore the homepage scroll
 * position once all ScrollTriggers and the How to Use pin exist). Returns a cancel function.
 */
export function afterMotionSetup(cb: () => void) {
  let cancelled = false
  schedule(() => {
    if (!cancelled) cb()
  })
  return () => {
    cancelled = true
  }
}

/**
 * The base of every animation hook: useGSAP (auto cleanup) + gsap.matchMedia,
 * so setup re-runs when the viewport crosses a breakpoint or the user toggles
 * reduced motion, and everything is reverted on unmount.
 */
export function useMotion(
  scope: RefObject<Element | null>,
  setup: Setup,
  dependencies: unknown[] = [],
  { defer = true }: Options = {},
) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      let cancelled = false
      const run = () => {
        if (cancelled) return
        mm.add(CONDITIONS, (ctx) => setup(ctx.conditions as MotionConditions), scope.current ?? undefined)
      }
      if (defer) schedule(run)
      else run()
      return () => {
        cancelled = true
        mm.revert()
      }
    },
    { scope, dependencies },
  )
}
