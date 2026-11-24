import { assets } from '../../content/site'
import { FRAME_COUNT } from './timeline'

/**
 * The How to Use video as a 46-frame WebP sequence (public/assets/howto/).
 * Frames are fetched + decoded off the critical path and drawn onto one canvas
 * by index. A missing frame falls back to the nearest decoded one, so scrubbing
 * never shows a blank or flickers.
 */

export type FrameMeta = { files: string[]; surface: number[]; w: number; h: number }

const fallbackMeta = (): FrameMeta => ({
  files: Array.from({ length: FRAME_COUNT }, (_, i) => `/assets/howto/frames/how_${String(i).padStart(2, '0')}.webp`),
  surface: Array(FRAME_COUNT).fill(0.3),
  w: 416,
  h: 915,
})

let metaPromise: Promise<FrameMeta> | null = null
export function loadFrameMeta(): Promise<FrameMeta> {
  metaPromise ??= fetch(assets.howtoFramesJson)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j) => ({
      files: j.files as string[],
      surface: j.liquidSurfaceY_fractionOfFrame as number[],
      w: j.frameSize?.w ?? 416,
      h: j.frameSize?.h ?? 915,
    }))
    .catch(() => fallbackMeta())
  return metaPromise
}

export class FrameSequence {
  private images: (HTMLImageElement | null)[] = []
  private ready: boolean[] = []
  private started = false
  onFrameReady: ((i: number) => void) | null = null
  private files: string[]

  constructor(files: string[]) {
    this.files = files
    this.images = files.map(() => null)
    this.ready = files.map(() => false)
  }

  /** Load the given frames (default: all), a few at a time, in the given order. */
  load(order: number[] = this.files.map((_, i) => i), concurrency = 6) {
    if (this.started) return
    this.started = true
    const queue = [...order]
    const next = (): Promise<void> | undefined => {
      const i = queue.shift()
      if (i === undefined) return
      const img = new Image()
      img.decoding = 'async'
      img.src = this.files[i]
      this.images[i] = img
      return img
        .decode()
        .then(() => {
          this.ready[i] = true
          this.onFrameReady?.(i)
        })
        .catch(() => {
          /* skip a failed frame — nearest() covers it */
        })
        .then(next)
    }
    for (let k = 0; k < concurrency; k++) next()
  }

  isReady(i: number) {
    return this.ready[i]
  }

  /** Index of the decoded frame closest to i, or -1. */
  nearest(i: number) {
    for (let d = 0; d < this.files.length; d++) {
      if (this.ready[i - d]) return i - d
      if (this.ready[i + d]) return i + d
    }
    return -1
  }

  draw(ctx: CanvasRenderingContext2D, i: number) {
    const img = this.images[i]
    if (!img || !this.ready[i]) return false
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height)
    return true
  }
}

/** Runs `fn` once, in idle time after the window load event — or right away if `now()` is called first. */
export function whenIdleAfterLoad(fn: () => void) {
  let done = false
  let idleId = 0
  let timer = 0
  const run = () => {
    if (done) return
    done = true
    fn()
  }
  const idle = () => {
    if (done) return
    if (typeof requestIdleCallback === 'function') idleId = requestIdleCallback(run, { timeout: 2500 })
    else timer = setTimeout(run, 300) as unknown as number // Safari < 18 has no requestIdleCallback
  }
  // After window load AND the first-contentful-paint entry (falls back to two frames + 3 s cap).
  let observer: PerformanceObserver | null = null
  let capTimer = 0
  const afterFcp = () => {
    const go = () => {
      observer?.disconnect()
      clearTimeout(capTimer)
      requestAnimationFrame(() => requestAnimationFrame(idle))
    }
    if (performance.getEntriesByName('first-contentful-paint').length) return go()
    try {
      observer = new PerformanceObserver((list) => {
        if (list.getEntriesByName('first-contentful-paint').length) go()
      })
      observer.observe({ type: 'paint', buffered: true })
      capTimer = window.setTimeout(go, 3000)
    } catch {
      go()
    }
  }
  if (document.readyState === 'complete') afterFcp()
  else window.addEventListener('load', afterFcp, { once: true })
  return {
    now: run,
    cancel: () => {
      done = true
      observer?.disconnect()
      clearTimeout(capTimer)
      window.removeEventListener('load', afterFcp)
      if (idleId) cancelIdleCallback(idleId)
      clearTimeout(timer)
    },
  }
}
