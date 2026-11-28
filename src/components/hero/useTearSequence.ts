import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

/**
 * Tear-and-pour state machine (HeroA_TearAndPour):
 *   idle → tear → pour (+750ms) → fill (+1900ms) → reward (+4600ms)
 * Auto-plays once the stage is ≥50% in view (after a short settle, so it isn't fired by a
 * visitor scrolling straight past), on desktop and mobile alike, unless the visitor has
 * interacted. It plays once; Reset hands control back to the visitor.
 */
export type TearPhase = 'idle' | 'tear' | 'pour' | 'fill' | 'reward'

export const TEAR_TIMING = { pour: 750, fill: 1900, reward: 4600, autoPlay: 600 } as const

export function useTearSequence({ autoPlay = true, stageRef }: { autoPlay?: boolean; stageRef: RefObject<HTMLElement | null> }) {
  const [phase, setPhase] = useState<TearPhase>('idle')
  const phaseRef = useRef<TearPhase>('idle')
  const timers = useRef<number[]>([])
  /** Set as soon as the visitor touches the sachet — cancels auto-play. */
  const touched = useRef(false)

  const go = useCallback((p: TearPhase) => {
    phaseRef.current = p
    setPhase(p)
  }, [])

  const clear = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }

  const tear = useCallback(() => {
    if (phaseRef.current !== 'idle') return
    go('tear')
    timers.current.push(
      window.setTimeout(() => go('pour'), TEAR_TIMING.pour),
      window.setTimeout(() => go('fill'), TEAR_TIMING.fill),
      window.setTimeout(() => go('reward'), TEAR_TIMING.reward),
    )
  }, [go])

  const reset = useCallback(() => {
    clear()
    go('idle')
  }, [go])

  // Auto-play: starts while the stage is at least half in view (the hero comes after the
  // opening film, so never on page load).
  useEffect(() => {
    if (!autoPlay) return
    let visible = false
    let played = false
    let t = 0
    const update = () => {
      clearTimeout(t)
      t = 0
      if (played || !visible || touched.current || phaseRef.current !== 'idle') return
      t = window.setTimeout(() => {
        if (touched.current || phaseRef.current !== 'idle') return
        played = true
        tear()
      }, TEAR_TIMING.autoPlay)
    }
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.intersectionRatio >= 0.5
        update()
      },
      { threshold: [0, 0.5, 1] },
    )
    if (stageRef.current) io.observe(stageRef.current)
    return () => {
      io.disconnect()
      clearTimeout(t)
    }
  }, [autoPlay, tear, stageRef])

  useEffect(() => clear, [])

  const markTouched = useCallback(() => {
    touched.current = true
  }, [])

  return { phase, tear, reset, markTouched }
}
