import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../animations'
import { site } from '../../content/site'
import { FrameSequence, loadFrameMeta } from '../howto/frameSequence'

const { howTo } = site
/** Film frames for each step: milk → powder goes in → it swirls → finished shake. */
const STEP_FRAMES: [from: number, to: number][] = [
  [0, 6],
  [6, 29],
  [29, 45],
]
const LAST = 45

/**
 * The three steps beside a glass that mixes itself as they scroll past (the same 46 frames as the
 * homepage's How to Use, without pinning the page). Reduced motion: the finished shake.
 */
export function MixingGlass() {
  const reduce = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const steps = useRef<HTMLOListElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const el = root.current
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    if (!el || !cv || !ctx) return
    let seq: FrameSequence | null = null
    let gone = false
    let raf = 0

    const update = () => {
      raf = 0
      const list = steps.current
      if (!list) return
      const box = list.getBoundingClientRect()
      // Each step is active while it crosses mid-screen; the shake is done just before the last one leaves.
      const p = reduce ? 1 : Math.max(0, Math.min(1, (innerHeight * 0.5 - box.top) / (box.height - innerHeight * 0.12)))
      const step = Math.min(2, Math.floor(p * 3))
      setActive(step)
      const [a, b] = STEP_FRAMES[step]
      const want = reduce ? LAST : Math.round(a + (b - a) * (p * 3 - step))
      const i = seq?.nearest(want) ?? -1
      if (i >= 0 && seq?.draw(ctx, i)) cv.dataset.frame = String(i)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }

    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        void loadFrameMeta().then((meta) => {
          if (gone) return
          seq = new FrameSequence(meta.files)
          seq.onFrameReady = onScroll
          void seq.load(reduce ? [LAST] : undefined)
        })
      },
      { rootMargin: '120% 0px' },
    )
    io.observe(el)
    update()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      gone = true
      io.disconnect()
      cancelAnimationFrame(raf)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
      seq?.dispose()
    }
  }, [reduce])

  return (
    <div ref={root} className="sp-make-grid">
      <figure className="sp-glass">
        <canvas ref={canvas} width={416} height={915} role="img" aria-label={howTo.glassLabel} />
        <figcaption>{howTo.servingSuggestion}</figcaption>
      </figure>
      <ol ref={steps} className="sp-steps">
        {howTo.steps.map((s, i) => (
          <li key={s.title} data-on={reduce || i === active}>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}
