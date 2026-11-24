import { useCallback, useEffect, useRef, useState } from 'react'
import { onIntro } from '../../animations'

/**
 * Tear-and-pour state machine (HeroA_TearAndPour):
 *   idle → tear → pour (+750ms) → fill (+1900ms) → reward (+4600ms)
 * Auto-plays 6.5 s after the intro finishes, unless the visitor has interacted.
 */
export type TearPhase = 'idle' | 'tear' | 'pour' | 'fill' | 'reward'

export const TEAR_TIMING = { pour: 750, fill: 1900, reward: 4600, autoPlay: 6500 } as const

export function useTearSequence({ autoPlay = true }: { autoPlay?: boolean } = {}) {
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

  // Auto-play timer starts only after the intro is gone.
  useEffect(() => {
    if (!autoPlay) return
    let t = 0
    const off = onIntro('done', () => {
      t = window.setTimeout(() => {
        if (!touched.current && phaseRef.current === 'idle') tear()
      }, TEAR_TIMING.autoPlay)
    })
    return () => {
      off()
      clearTimeout(t)
    }
  }, [autoPlay, tear])

  useEffect(() => clear, [])

  const markTouched = useCallback(() => {
    touched.current = true
  }, [])

  return { phase, tear, reset, markTouched }
}
