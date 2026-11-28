import { useEffect, useRef, useState, type Ref } from 'react'
import { CONDITIONS, gsap, scrollToHash, ScrollTrigger, useMotion, useReducedMotion } from '../../animations'
import { assets, site } from '../../content/site'
import { FrameSequence, markFilmFramesSettled, whenIdleAfterPaint } from '../../lib/frameSequence'
import { Img } from '../ui/Img'
import { FILM_PIN_VH, filmVals, frameFor, keyframesFirst } from './filmTimeline'
import './film.css'

const { film } = site
const F = assets.landingFrames
const CREAM = '#F3EADC'

type FrameSet = 'desktop' | 'mobile'
const frameUrl = (set: FrameSet, i: number) => `${F[set].dir}/land_${String(i).padStart(3, '0')}.webp`

/**
 * Opening scroll film (Landing_OpeningFilm.dc.html): a pinned stage whose 229-frame WebP
 * sequence is scrubbed by scroll, with real HTML text beats on top, flowing into Hero A.
 * Desktop/tablet (≥768px) draws the 1280×720 set with "cover"; mobile draws the 800×720
 * centre crop fitted to the width at ~46% of the screen height. The set is picked once, at
 * load, so only one is ever downloaded. Reduced motion: no pin — one still (the ring) with
 * beat 1, then beat 3 below it.
 */
export function OpeningFilm() {
  const reduce = useReducedMotion()
  return reduce ? <FilmStill /> : <FilmScroll />
}

function Swoosh({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 230 26" className={`film-swoosh block ${className}`}>
      <path d="M2 18 C 60 4, 150 2, 228 14" fill="none" stroke="#C9962B" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  )
}

function Chrome({ headRef }: { headRef?: Ref<HTMLDivElement> }) {
  return (
    <div ref={headRef} className="film-head">
      <Img src={assets.wordmark} deferred={false} alt={site.brand.name} width={559} height={110} className="film-wordmark" />
      <button type="button" className="film-skip" onClick={() => scrollToHash(film.skipHref)}>
        {film.skip}
      </button>
    </div>
  )
}

const [b1, b2] = film.beats

/** On mobile the ring's opening only fits the headline, so the line below moves under the film band (Beat1Below). */
function Beat1() {
  return (
    <>
      <p className="film-eyebrow">{b1.eyebrow}</p>
      <h2 className="film-h film-h1b">
        {b1.line1}
        <br />
        <span className="film-accent">{b1.accent}</span>
      </h2>
      <Swoosh className="mx-auto film-swoosh-1" />
      <p className="film-body film-body-1 max-md:hidden">{b1.text}</p>
    </>
  )
}
const beat1Below = <p className="film-body film-body-1">{b1.text}</p>

function Beat3() {
  return (
    <>
      <p className="film-eyebrow">{film.sealed.eyebrow}</p>
      <h2 className="film-h film-h3b">
        <span className="text-choc-accent">{film.sealed.strong}</span>
        {film.sealed.line1Rest}
        <br />
        <span className="font-bold italic">{film.sealed.accent}</span>
      </h2>
      <Swoosh className="mx-auto film-swoosh-3" />
      <p className="film-ritual">{film.sealed.ritual}</p>
    </>
  )
}

function Cue({ label }: { label: string }) {
  return (
    <>
      <span className="film-cue-label">{label}</span>
      <span aria-hidden="true" className="film-cue-track">
        <span className="film-cue" />
      </span>
    </>
  )
}

function FilmScroll() {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const t0 = useRef<HTMLDivElement>(null)
  const t1 = useRef<HTMLDivElement>(null)
  const t1b = useRef<HTMLDivElement>(null)
  const t2 = useRef<HTMLDivElement>(null)
  const t3 = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const railFill = useRef<HTMLDivElement>(null)
  const dots = useRef<(HTMLSpanElement | null)[]>([])
  const endCue = useRef<HTMLDivElement>(null)

  // Picked once, at load — never both sets.
  const [set] = useState<FrameSet>(() => (matchMedia(CONDITIONS.isMobile).matches ? 'mobile' : 'desktop'))
  const seq = useRef<FrameSequence | null>(null)
  const st = useRef({ want: 0, drawn: -2, p: -1, startLoad: null as null | (() => void) })

  const draw = (force = false) => {
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const s = seq.current
    const j = s ? s.nearestBelow(st.current.want) : -1
    if (j === st.current.drawn && !force) return
    ctx.fillStyle = CREAM
    ctx.fillRect(0, 0, cv.width, cv.height)
    const img = j >= 0 ? s?.image(j) : null
    if (img) {
      const { w: iw, h: ih } = F[set]
      if (set === 'desktop') {
        const k = Math.max(cv.width / iw, cv.height / ih) // cover, centred
        const w = iw * k
        const h = ih * k
        ctx.drawImage(img, (cv.width - w) / 2, (cv.height - h) / 2, w, h)
      } else {
        const k = Math.min(cv.width / iw, cv.height / ih) // fit to width, centred at 46% of the height
        const w = iw * k
        const h = ih * k
        const y = Math.min(Math.max(0, cv.height * 0.46 - h / 2), cv.height - h)
        ctx.drawImage(img, (cv.width - w) / 2, y, w, h)
      }
    }
    st.current.drawn = j
    cv.dataset.frame = String(j) // which frame is on screen (handy for QA)
  }

  const apply = (p: number) => {
    if (Math.abs(p - st.current.p) < 1e-4) return
    st.current.p = p
    if (p > 0.001) st.current.startLoad?.() // scrolled before idle time: start loading now
    const v = filmVals(p)
    const fade = (el: HTMLElement | null, o: number, vars: Record<string, string> = {}) => {
      if (!el) return
      el.style.opacity = o.toFixed(3)
      for (const [k, val] of Object.entries(vars)) el.style.setProperty(k, val)
    }
    fade(t0.current, v.t0o, { '--ty': `${v.t0y.toFixed(1)}px` })
    fade(t1.current, v.t1o, { '--ty': `${v.t1y.toFixed(1)}px` })
    fade(t1b.current, v.t1o, { '--ty': `${v.t1y.toFixed(1)}px` })
    fade(t2.current, v.t2o, { '--tx': `${v.t2x.toFixed(1)}px` })
    fade(t3.current, v.t3o, { '--ty': `${v.t3y.toFixed(1)}px` })
    if (head.current) {
      head.current.style.opacity = v.headO.toFixed(3)
      head.current.style.visibility = v.headO > 0 ? 'visible' : 'hidden'
    }
    if (rail.current) rail.current.style.opacity = String(v.railO)
    if (railFill.current) railFill.current.style.transform = `scaleY(${v.railH.toFixed(4)})`
    dots.current.forEach((d, i) => {
      if (!d) return
      d.dataset.on = String(v.dots[i].on)
      d.dataset.now = String(v.dots[i].now)
    })
    if (endCue.current) endCue.current.style.opacity = String(v.endCueO)
    st.current.want = frameFor(p)
    draw()
  }

  // Canvas sized to the stage (pixel density capped at 2), repainted on resize.
  useEffect(() => {
    const cv = canvas.current
    const box = stage.current
    if (!cv || !box) return
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.round(box.clientWidth * dpr)
      const h = Math.round(box.clientHeight * dpr)
      if (cv.width === w && cv.height === h) return
      cv.width = w
      cv.height = h
      draw(true)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
    // draw only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Frames: after first paint, in idle time — keyframes (every 8th) first, then the rest.
  // Released when the visitor leaves the homepage.
  useEffect(() => {
    const state = st.current
    const s = new FrameSequence(Array.from({ length: F.count }, (_, i) => frameUrl(set, i)))
    seq.current = s
    s.onFrameReady = () => draw()
    let idleRefresh = 0
    const idle = whenIdleAfterPaint(() => {
      // The opening keyframes (0, 8 … 56: the fly-in and the ring) jump the queue.
      s.load(keyframesFirst(F.count, 8), 6, 8).then(() => {
        markFilmFramesSettled()
        // Frames don't change layout, but re-measure once everything is in (fonts/images may have shifted it).
        const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200))
        idleRefresh = ric(() => ScrollTrigger.refresh()) as number
      })
    })
    state.startLoad = idle.now
    return () => {
      idle.cancel()
      state.startLoad = null
      if (idleRefresh) (window.cancelIdleCallback ?? clearTimeout)(idleRefresh)
      s.dispose()
      seq.current = null
      state.drawn = -2
      markFilmFramesSettled() // never hold the lower sections back
    }
    // draw only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set])

  // Pin + scrub. Not deferred: this is the first section, so its pin exists before any other trigger.
  useMotion(
    root,
    (c) => {
      const proxy = { p: 0 }
      st.current.p = -1
      apply(0)
      const tween = gsap.to(proxy, {
        p: 1,
        ease: 'none',
        onUpdate: () => apply(proxy.p),
        scrollTrigger: {
          id: 'film',
          trigger: stage.current,
          start: 'top top',
          end: () => `+=${(stage.current?.offsetHeight ?? innerHeight) * (c.isMobile ? FILM_PIN_VH.mobile : FILM_PIN_VH.desktop)}`,
          pin: true,
          scrub: c.isMobile ? 0.3 : true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      })
      return () => tween.kill()
    },
    [],
    { defer: false },
  )

  return (
    <section ref={root} aria-label={film.label} className="film relative">
      <div ref={stage} className="film-stage">
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 block size-full" />

        <Chrome headRef={head} />

        <div ref={t0} className="film-txt film-t0">
          <p className="film-eyebrow film-eyebrow-0">{film.opening.eyebrow}</p>
          <p className="film-h film-h0">
            {film.opening.line1}
            <br />
            <span className="film-accent">{film.opening.accent}</span>
          </p>
          <div className="film-cue-wrap">
            <Cue label={film.opening.cue} />
          </div>
        </div>

        <div ref={t1} className="film-txt film-t1" style={{ opacity: 0 }}>
          <Beat1 />
        </div>
        <div ref={t1b} className="film-txt film-below md:hidden" style={{ opacity: 0 }}>
          {beat1Below}
        </div>

        <div ref={t2} className="film-txt film-t2" style={{ opacity: 0 }}>
          <div aria-hidden="true" className="film-glow" />
          <p className="film-eyebrow">{b2.eyebrow}</p>
          <h2 className="film-h film-h2b">
            {b2.line1}
            <br />
            <span className="film-accent">{b2.accent}</span>
          </h2>
          <Swoosh className="film-swoosh-2" />
          <p className="film-body film-body-2">{b2.text}</p>
        </div>

        <div ref={t3} className="film-txt film-t3" style={{ opacity: 0 }}>
          <Beat3 />
        </div>

        <div ref={rail} aria-hidden="true" className="film-rail" style={{ opacity: 0 }}>
          <div ref={railFill} className="film-rail-fill" />
          {[0, 50, 100].map((top, i) => (
            <span
              key={top}
              ref={(el) => {
                dots.current[i] = el
              }}
              className="film-dot"
              style={{ top: `calc(${top}% - 7px)` }}
            />
          ))}
        </div>

        <div ref={endCue} className="film-endcue" style={{ opacity: 0 }}>
          <Cue label={film.endCue} />
        </div>
      </div>
    </section>
  )
}

/** Reduced motion: no pin, no scrubbing — the ring still with beat 1, then beat 3, then the hero. */
function FilmStill() {
  useEffect(() => markFilmFramesSettled(), [])
  return (
    <section aria-label={film.label} className="film film-still relative">
      <div className="film-still-top">
        <Chrome />
        <div className="film-still-band">
          <picture>
            <source media={CONDITIONS.isMobile} srcSet={frameUrl('mobile', 71)} width={F.mobile.w} height={F.mobile.h} />
            <img
              src={frameUrl('desktop', 71)}
              width={F.desktop.w}
              height={F.desktop.h}
              alt=""
              aria-hidden="true"
              className="film-still-img"
              draggable={false}
            />
          </picture>
          <div className="film-txt film-t1 film-still-t1">
            <Beat1 />
          </div>
        </div>
      </div>
      <div className="film-still-below md:hidden">{beat1Below}</div>
      <div className="film-still-t3">
        <Beat3 />
      </div>
    </section>
  )
}
