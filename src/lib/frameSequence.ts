/**
 * Scroll-scrubbed image sequences (the opening film, How to Use). Frames are fetched and
 * decoded off the critical path, a few at a time, in the order given, and drawn onto a
 * canvas by index. A missing frame falls back to the nearest decoded one, so scrubbing
 * never shows a blank or flickers.
 */
export class FrameSequence {
  private images: (HTMLImageElement | null)[]
  private ready: boolean[]
  private started = false
  private disposed = false
  onFrameReady: ((i: number) => void) | null = null
  private files: string[]

  constructor(files: string[]) {
    this.files = files
    this.images = files.map(() => null)
    this.ready = files.map(() => false)
  }

  get count() {
    return this.files.length
  }

  /**
   * Load the given frames (default: all), `concurrency` at a time, in the given order.
   * The first `highPriority` frames are fetched ahead of the page's other deferred images.
   * Resolves once every requested frame has loaded or failed (or the sequence was disposed).
   */
  load(order: number[] = this.files.map((_, i) => i), concurrency = 6, highPriority = 0): Promise<void> {
    if (this.started) return Promise.resolve()
    this.started = true
    const queue = [...order]
    let n = 0
    const next = (): Promise<void> => {
      const i = queue.shift()
      if (i === undefined || this.disposed) return Promise.resolve()
      const img = new Image()
      img.decoding = 'async'
      if (n++ < highPriority) img.fetchPriority = 'high'
      img.src = this.files[i]
      this.images[i] = img
      return img
        .decode()
        .then(() => {
          if (this.disposed) return
          this.ready[i] = true
          this.onFrameReady?.(i)
        })
        .catch(() => {
          /* skip a failed frame — nearest() covers it */
        })
        .then(next)
    }
    return Promise.all(Array.from({ length: concurrency }, next)).then(() => undefined)
  }

  isReady(i: number) {
    return this.ready[i]
  }

  /** The decoded image for frame i (null until it is ready). */
  image(i: number) {
    return this.ready[i] ? this.images[i] : null
  }

  /** Index of the decoded frame closest to i, or -1. */
  nearest(i: number) {
    for (let d = 0; d < this.files.length; d++) {
      if (this.ready[i - d]) return i - d
      if (this.ready[i + d]) return i + d
    }
    return -1
  }

  /** The nearest decoded frame at or below i (so a scrub never jumps ahead), else the nearest above, else -1. */
  nearestBelow(i: number) {
    for (let j = i; j >= 0; j--) if (this.ready[j]) return j
    for (let j = i + 1; j < this.files.length; j++) if (this.ready[j]) return j
    return -1
  }

  /** Stretch frame i over the whole canvas (the canvas already has the frame's aspect ratio). */
  draw(ctx: CanvasRenderingContext2D, i: number) {
    const img = this.image(i)
    if (!img) return false
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height)
    return true
  }

  /** Stop loading and let the browser release every decoded frame. */
  dispose() {
    this.disposed = true
    this.onFrameReady = null
    for (const img of this.images) if (img) img.src = ''
    this.images = this.files.map(() => null)
    this.ready = this.files.map(() => false)
  }
}

/* ── Load order between sequences ────────────────────────────────────────────
 * The opening film is the first thing on the homepage, so its frames go first; lower
 * sequences (How to Use) wait for it unless their section is actually coming into view.
 */
let filmSettled = false
const filmSubs = new Set<() => void>()
/** Called by the opening film once its frames are loaded (or it unmounts / needs only one). */
export function markFilmFramesSettled() {
  if (filmSettled) return
  filmSettled = true
  filmSubs.forEach((cb) => cb())
  filmSubs.clear()
}
/** Runs `cb` once the opening film's frames have settled (immediately if they have). Returns a cancel. */
export function afterFilmFrames(cb: () => void) {
  if (filmSettled) {
    cb()
    return () => {}
  }
  filmSubs.add(cb)
  return () => {
    filmSubs.delete(cb)
  }
}

/** Runs `fn` once, in idle time after first paint — or right away if `now()` is called first. */
export function whenIdleAfterPaint(fn: () => void, { timeout = 1200 } = {}) {
  let done = false
  let idleId = 0
  let timer = 0
  let raf = 0
  const run = () => {
    if (done) return
    done = true
    fn()
  }
  raf = requestAnimationFrame(() => {
    raf = requestAnimationFrame(() => {
      if (typeof requestIdleCallback === 'function') idleId = requestIdleCallback(run, { timeout })
      else timer = window.setTimeout(run, 200) // Safari < 18 has no requestIdleCallback
    })
  })
  return {
    now: run,
    cancel: () => {
      done = true
      cancelAnimationFrame(raf)
      if (idleId) cancelIdleCallback(idleId)
      clearTimeout(timer)
    },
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
