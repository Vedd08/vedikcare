import { useEffect, useRef, useState } from 'react'
import { formatPaise } from '../../content/site'

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const easeOut = (x: number) => 1 - (1 - x) ** 3

/**
 * A rupee amount that counts to its new value (and glows briefly) whenever it changes, e.g.
 * ₹2,239.20 → ₹2,339.20 when cash on delivery is picked. Screen readers get only the final value.
 * With reduced motion it simply changes.
 */
export function AnimatedAmount({ paise, className = '' }: { paise: number; className?: string }) {
  const [shown, setShown] = useState(paise)
  const current = useRef(paise)
  const el = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const from = current.current
    if (from === paise) return
    const still = reduced()
    const duration = still ? 0 : 650
    const start = performance.now()
    let raf = requestAnimationFrame(function step(now) {
      const p = duration ? Math.min(1, (now - start) / duration) : 1
      current.current = Math.round(from + (paise - from) * easeOut(p))
      setShown(current.current)
      if (p < 1) raf = requestAnimationFrame(step)
    })
    if (!still)
      el.current?.animate(
        [
          { transform: 'scale(1)', textShadow: '0 0 0 rgba(201,150,43,0)' },
          { transform: 'scale(1.07)', textShadow: '0 0 14px rgba(201,150,43,.55)' },
          { transform: 'scale(1)', textShadow: '0 0 0 rgba(201,150,43,0)' },
        ],
        { duration: 600, easing: 'cubic-bezier(.22,1,.36,1)' },
      )
    return () => cancelAnimationFrame(raf)
  }, [paise])

  return (
    <span ref={el} className={`inline-block tabular-nums ${className}`}>
      <span aria-hidden="true">{formatPaise(shown)}</span>
      <span className="sr-only">{formatPaise(paise)}</span>
    </span>
  )
}
