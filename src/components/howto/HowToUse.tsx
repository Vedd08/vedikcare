import { useEffect, useRef, type CSSProperties } from 'react'
import { gsap, onIntro, useIsMobile, useMotion, useReducedMotion, useSectionReveal } from '../../animations'
import { assets, site } from '../../content/site'
import { Swoosh } from '../ui/Swoosh'
import { FrameSequence, loadFrameMeta, whenIdleAfterLoad, type FrameMeta } from './frameSequence'
import { DESKTOP_PATH, sceneAt, type SachetPath, type Scene } from './timeline'
import './howto.css'
import { Img } from '../ui/Img'

const { howTo } = site

/**
 * Stage coordinates in design px. The canvas (W×H) is scaled to fit the pinned
 * 100svh stage, so 1440×900 is pixel-exact and smaller screens scale down.
 * Mobile uses its own canvas with the text above the glass.
 */
const DESKTOP = {
  W: 1440,
  H: 900,
  dist: 1800,
  headingTop: 64,
  h2: 52,
  swoosh: [200, 22],
  rail: { x: 86, y: 250, h: 330 },
  steps: { w: 340, h: 340, num: 120, title: 64, text: 18, textW: 320, gap: 28 },
  glass: { x: 760, y: 500, w: 250 },
  sachet: { x: 720, y: 540, w: 176 },
  pills: { x: 990, y: 290, big: 20, small: 11 },
  when: { x: 990, y: 500, w: 360 } as { x: number; y: number; w: number } | null,
  glow: { x: 760, y: 500, size: 620 },
  strip: 260,
  hintBottom: 56,
  path: DESKTOP_PATH as SachetPath,
  /** Dim the heading while the pouring sachet passes over it. */
  dimHeading: true,
}
const MOBILE: typeof DESKTOP = {
  W: 390,
  H: 820,
  dist: 1100,
  headingTop: 36,
  h2: 34,
  swoosh: [150, 17],
  rail: { x: 24, y: 146, h: 150 },
  steps: { w: 300, h: 170, num: 52, title: 36, text: 15, textW: 290, gap: 18 },
  glass: { x: 215, y: 600, w: 140 },
  sachet: { x: 195, y: 630, w: 106 },
  pills: { x: 16, y: 395, big: 16, small: 9 },
  when: null,
  glow: { x: 215, y: 600, size: 360 },
  strip: 150,
  hintBottom: 18,
  // Starts off-stage left between the text and the glass; pours at the design height (clears the glass mouth).
  path: { start: { sx: -600, sy: -267, sr: -30 }, pour: { sx: -56, sy: -384 } },
  dimHeading: false,
}
type Layout = typeof DESKTOP

const FRAME_RATIO = 915 / 416
const SACHET_RATIO = 908 / 620
const GLOW_MAX = 0.4
const BG_FROM = 'rgb(241,230,214)'
const BG_TO = 'rgb(232,213,188)'

const css = (el: HTMLElement | null, prop: 'opacity' | 'transform', value: string) => {
  if (el) el.style[prop] = value
}

const powder = Array.from({ length: 22 }, (_, i) => {
  const sz = 2 + ((i * 37) % 5) * 0.8
  return {
    left: `${(i * 29) % 100}%`,
    width: sz,
    height: sz,
    '--dx': `${((i * 53) % 17) - 8}px`,
    animationDelay: `${(i * 0.041).toFixed(2)}s`,
  } as CSSProperties
})

export function HowToUse() {
  const mobile = useIsMobile()
  const reduce = useReducedMotion()
  // Remount the stage when the layout switches, so pin + refs start clean.
  return <HowToStage key={`${mobile ? 'm' : 'd'}${reduce ? 'r' : ''}`} L={mobile ? MOBILE : DESKTOP} mobile={mobile} reduce={reduce} />
}

function HowToStage({ L, mobile, reduce }: { L: Layout; mobile: boolean; reduce: boolean }) {
  const root = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasBoxRef = useRef<HTMLDivElement>(null)
  const r = {
    overlay: useRef<HTMLDivElement>(null),
    strip: useRef<HTMLDivElement>(null),
    glow: useRef<HTMLDivElement>(null),
    railFill: useRef<HTMLDivElement>(null),
    nodes: useRef<(HTMLSpanElement | null)[]>([]),
    steps: useRef<(HTMLDivElement | null)[]>([]),
    glassWrap: useRef<HTMLDivElement>(null),
    canvas: useRef<HTMLCanvasElement>(null),
    sachet: useRef<HTMLDivElement>(null),
    powder: useRef<HTMLDivElement>(null),
    pills: useRef<(HTMLDivElement | null)[]>([]),
    when: useRef<HTMLDivElement>(null),
    hint: useRef<HTMLParagraphElement>(null),
    heading: useRef<HTMLDivElement>(null),
  }
  const seqRef = useRef<FrameSequence | null>(null)
  const metaRef = useRef<FrameMeta | null>(null)
  const state = useRef({ step: -1, frame: -1, drawn: -1, p: 0 })
  useSectionReveal(root)

  const gh = L.glass.w * FRAME_RATIO
  const sw = L.sachet.w
  const sh = sw * SACHET_RATIO
  const k = sw / DESKTOP.sachet.w

  /** Draw the wanted frame, or the nearest decoded one. */
  const drawFrame = () => {
    const seq = seqRef.current
    const ctx = r.canvas.current?.getContext('2d')
    if (!seq || !ctx) return
    const near = seq.nearest(state.current.frame)
    if (near < 0 || near === state.current.drawn) return
    if (seq.draw(ctx, near)) {
      state.current.drawn = near
      ctx.canvas.dataset.frame = String(near) // which frame is on screen (handy for QA)
    }
  }

  const apply = (p: number) => {
    const s: Scene = sceneAt(p, L.path)
    const st = state.current
    st.p = p
    if (r.overlay.current) r.overlay.current.style.opacity = String(s.p)
    css(r.strip.current, 'transform', `translate(${s.stripX.toFixed(2)}%, -50%)`)
    css(r.glow.current, 'opacity', (s.glow / GLOW_MAX).toFixed(3))
    css(r.railFill.current, 'transform', `scaleY(${s.p.toFixed(4)})`)
    r.nodes.current.forEach((n, i) => {
      if (!n) return
      n.dataset.on = String(s.nodesOn[i])
      n.dataset.now = String(s.step === i)
    })
    if (s.step !== st.step) {
      st.step = s.step
      r.steps.current.forEach((el, i) => {
        if (el) el.dataset.pos = i < s.step ? 'past' : i === s.step ? 'now' : 'next'
      })
    }
    if (s.frame !== st.frame) {
      st.frame = s.frame
      drawFrame()
    }
    css(r.glassWrap.current, 'transform', `translate(-50%, -50%) scale(${s.glassScale.toFixed(4)})`)
    const sx = s.sx * k
    const sy = s.sy * k
    css(r.sachet.current, 'opacity', s.sachetOpacity.toFixed(3))
    if (L.dimHeading) css(r.heading.current, 'opacity', s.headingDim.toFixed(3))
    css(r.sachet.current, 'transform', `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) rotate(${s.sr.toFixed(2)}deg)`)

    // Powder: from the sachet opening (top centre, rotated with the sachet) down to the liquid surface.
    const pw = r.powder.current
    if (pw) pw.dataset.on = String(s.pouring)
    if (pw && s.pouring) {
      const th = (s.sr * Math.PI) / 180
      const ox = L.sachet.x + sx + 0.42 * sh * Math.sin(th)
      const oy = L.sachet.y + sy - 0.42 * sh * Math.cos(th)
      const surfaceFrac = metaRef.current?.surface[s.frame] ?? 0.3
      const glassTop = L.glass.y - (gh * s.glassScale) / 2
      const fd = glassTop + surfaceFrac * gh * s.glassScale - oy
      pw.style.transform = `translate(${(ox - 11 * k).toFixed(1)}px, ${oy.toFixed(1)}px)`
      pw.style.setProperty('--fd', `${Math.max(0, fd).toFixed(0)}px`)
    }
    r.pills.current.forEach((el, i) => {
      if (el) el.dataset.on = String(s.pillsOn[i])
    })
    if (r.when.current) r.when.current.dataset.on = String(s.whenOn)
    css(r.hint.current, 'opacity', s.hintOn ? '1' : '0')
  }

  // Scale the design canvas to the stage.
  useEffect(() => {
    const stage = stageRef.current
    const box = canvasBoxRef.current
    if (!stage || !box) return
    const fit = () => {
      const s = Math.min(stage.clientWidth / L.W, stage.clientHeight / L.H)
      stage.style.setProperty('--s', String(s))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [L])

  // Frames: load after the intro, in idle time after window load — or as soon as the section nears the viewport.
  useEffect(() => {
    let cancelled = false
    const start = () =>
      loadFrameMeta().then((meta) => {
        if (cancelled) return
        metaRef.current = meta
        const seq = new FrameSequence(meta.files)
        seqRef.current = seq
        seq.onFrameReady = () => drawFrame()
        // Reduced motion only needs the finished frame; otherwise load in scroll order.
        seq.load(reduce ? [meta.files.length - 1] : undefined)
      })
    let started = false
    const go = () => {
      if (started) return
      started = true
      start()
    }
    // Wait for the intro to finish (scrolling is locked until then, so the frames can't be
    // needed sooner and must not compete with it), then load in idle time after window load.
    let idle: ReturnType<typeof whenIdleAfterLoad> | null = null
    const offIntro = onIntro('done', () => {
      idle = whenIdleAfterLoad(go)
    })
    const io = new IntersectionObserver(([e]) => e.isIntersecting && go(), { rootMargin: '150% 0px' })
    if (root.current) io.observe(root.current)
    return () => {
      cancelled = true
      offIntro()
      idle?.cancel()
      io.disconnect()
      if (seqRef.current) seqRef.current.onFrameReady = null
    }
    // drawFrame only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce])

  // Pin + scrub. Reduced motion: no pin, finished state.
  useMotion(
    root,
    () => {
      if (reduce) {
        apply(1)
        return
      }
      const proxy = { p: 0 }
      apply(0)
      const tween = gsap.to(proxy, {
        p: 1,
        ease: 'none',
        onUpdate: () => apply(proxy.p),
        scrollTrigger: {
          trigger: stageRef.current,
          start: 'top top',
          end: `+=${L.dist}`,
          pin: true,
          scrub: mobile ? 0.4 : true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      })
      return () => tween.kill()
    },
    [L, reduce],
  )

  const stepsBox = (
    <div className="relative" style={{ width: L.steps.w, height: L.steps.h }}>
      {howTo.steps.map((st, i) => (
        <div
          key={st.title}
          ref={(el) => {
            r.steps.current[i] = el
          }}
          data-pos={i === 0 ? 'now' : 'next'}
          className="howto-step absolute left-0 top-0 w-full"
        >
          <div
            data-num={st.num}
            className="howto-num font-display font-extrabold leading-[.9]"
            style={{ fontSize: L.steps.num }}
          />
          <h3 className="m-0 mt-2 font-display font-extrabold leading-none text-ink" style={{ fontSize: L.steps.title }}>
            {st.title}
            <span className="text-gold">.</span>
          </h3>
          <p className="mt-4 font-medium leading-[1.6] text-body max-md:mt-2" style={{ fontSize: L.steps.text, maxWidth: L.steps.textW }}>
            {st.text}
          </p>
        </div>
      ))}
    </div>
  )

  const staticSteps = (
    <ol className="m-0 flex list-none flex-col gap-4 p-0" style={{ width: L.steps.w }}>
      {howTo.steps.map((st) => (
        <li key={st.title} className="flex gap-3">
          <span aria-hidden="true" data-num={st.num} className="howto-num min-w-11 font-display text-[34px] font-extrabold leading-none" />
          <div>
            <h3 className="m-0 font-display text-[28px] font-extrabold leading-none text-ink">
              {st.title}
              <span className="text-gold">.</span>
            </h3>
            <p className="mt-1 text-[15px] font-medium leading-normal text-body">{st.text}</p>
          </div>
        </li>
      ))}
    </ol>
  )

  return (
    <>
      <section ref={root} id={howTo.id} aria-labelledby="h-how" className="relative" style={{ background: BG_FROM }}>
        <div ref={stageRef} className="relative h-svh overflow-hidden" style={{ '--s': 1 } as CSSProperties}>
          <div ref={r.overlay} aria-hidden="true" className="absolute inset-0" style={{ background: BG_TO, opacity: 0 }} />

          {/* Giant outlined strip */}
          <div
            ref={r.strip}
            aria-hidden="true"
            data-num={howTo.strip}
            className="howto-strip absolute left-0 top-1/2 whitespace-nowrap font-display font-extrabold italic leading-none"
            style={{ fontSize: `calc(${L.strip}px * var(--s))`, transform: 'translate(0%, -50%)' }}
          />

          {/* Design canvas */}
          <div
            ref={canvasBoxRef}
            className="absolute left-1/2 top-1/2"
            style={{ width: L.W, height: L.H, transform: 'translate(-50%, -50%) scale(var(--s))' }}
          >
            <div
              ref={r.glow}
              aria-hidden="true"
              className="absolute rounded-full"
              style={{
                left: L.glow.x - L.glow.size / 2,
                top: L.glow.y - L.glow.size / 2,
                width: L.glow.size,
                height: L.glow.size,
                background: `radial-gradient(closest-side, rgba(201,150,43,${GLOW_MAX}), rgba(201,150,43,0))`,
                opacity: 0.3,
              }}
            />

            <div ref={r.heading} className="relative z-[2] flex flex-col items-center text-center" style={{ paddingTop: L.headingTop }}>
              <p data-reveal="up" className="eyebrow mb-3 text-gold-text">
                {howTo.eyebrow}
              </p>
              <h2 id="h-how" className="m-0 font-display font-extrabold leading-[1.06] text-ink" style={{ fontSize: L.h2 }}>
                <span className="mask-line">
                  <span>{howTo.title}</span>
                </span>
              </h2>
              <Swoosh width={L.swoosh[0]} height={L.swoosh[1]} className="mx-auto mt-1.5" />
            </div>

            {/* Rail + steps */}
            <div className="absolute z-[3] flex items-start" style={{ left: L.rail.x, top: L.rail.y, gap: L.steps.gap }}>
              {!reduce && (
                <div aria-hidden="true" className="relative mt-2 w-[3px] rounded-[3px] bg-gold-text/18" style={{ height: L.rail.h }}>
                  <div
                    ref={r.railFill}
                    className="absolute inset-0 origin-top rounded-[3px]"
                    style={{ background: 'linear-gradient(180deg, #C9962B, #E9C46A)', transform: 'scaleY(0)' }}
                  />
                  {[0, 0.5, 1].map((t, i) => (
                    <span
                      key={t}
                      ref={(el) => {
                        r.nodes.current[i] = el
                      }}
                      className="howto-node absolute -left-[7px] size-[17px] rounded-full border-2 border-gold"
                      style={{ top: `calc(${t * 100}% - 8px)` }}
                    />
                  ))}
                </div>
              )}
              {reduce ? staticSteps : <div aria-hidden="true">{stepsBox}</div>}
            </div>

            {/* Centre column */}
            <div
              ref={r.glassWrap}
              className="absolute z-[2]"
              style={{ left: L.glass.x, top: L.glass.y, width: L.glass.w, transform: 'translate(-50%, -50%)' }}
            >
              <div role="img" aria-label={howTo.glassLabel} className="relative w-full" style={{ aspectRatio: '416 / 915' }}>
                <canvas ref={r.canvas} width={416} height={915} className="absolute inset-0 block size-full" />
              </div>
              <p className="-mt-1 text-center text-[11px] font-medium text-caption">{howTo.servingSuggestion}</p>
            </div>

            <div ref={r.powder} aria-hidden="true" className="howto-powder absolute left-0 top-0 z-[2] h-px" style={{ width: 22 * k }}>
              {powder.map((style, i) => (
                <span key={i} style={style} />
              ))}
            </div>

            <div
              ref={r.sachet}
              className="absolute z-[2]"
              style={{ left: L.sachet.x, top: L.sachet.y, width: sw, transform: 'translate(-50%, -50%)', opacity: 0 }}
            >
              <Img
                src={assets.sachetTornBody}
                alt={howTo.sachetAlt}
                width={620}
                height={908}
                loading="lazy"
                decoding="async"
                className="block h-auto w-full drop-shadow-[0_18px_22px_rgba(74,36,22,.22)]"
              />
            </div>

            <div className="absolute z-[3] flex flex-col items-start gap-3" style={{ left: L.pills.x, top: L.pills.y }}>
              {howTo.pills.map((pl, i) => (
                <div
                  key={pl.small}
                  ref={(el) => {
                    r.pills.current[i] = el
                  }}
                  className="howto-pill whitespace-nowrap rounded-full border border-gold/50 bg-card px-[18px] py-2.5 shadow-[0_10px_24px_rgba(74,36,22,.12)] max-md:px-3 max-md:py-1.5"
                >
                  <span className="font-extrabold text-ink" style={{ fontSize: L.pills.big }}>
                    {pl.big}
                  </span>
                  <span className="ml-1.5 font-semibold tracking-[.08em] text-muted" style={{ fontSize: L.pills.small }}>
                    {pl.small}
                  </span>
                </div>
              ))}
            </div>

            {L.when && (
              <div
                ref={r.when}
                className="howto-when absolute z-[3] flex flex-col gap-3"
                style={{ left: L.when.x, top: L.when.y, width: L.when.w }}
              >
                {howTo.when.map((w) => (
                  <WhenCard key={w.title} title={w.title} text={w.text} />
                ))}
              </div>
            )}

            <p
              ref={r.hint}
              aria-hidden="true"
              className="howto-hint absolute inset-x-0 z-[3] m-0 text-center text-xs font-bold tracking-[.2em] text-gold-text"
              style={{ bottom: L.hintBottom, opacity: reduce ? 0 : 1 }}
            >
              {howTo.scrollHint}
            </p>
          </div>

          {!reduce && (
            <ol className="sr-only">
              {howTo.steps.map((st) => (
                <li key={st.title}>
                  {st.title}: {st.text}
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      {!L.when && <MobileWhen />}
    </>
  )
}

function WhenCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-[20px] border border-gold/30 bg-[rgba(255,251,246,.92)] px-5 py-4">
      <p className="m-0 text-[11px] font-extrabold tracking-[.2em] text-gold-text">{howTo.whenLabel}</p>
      <h3 className="mt-1.5 text-[17px] font-bold text-ink">{title}</h3>
      <p className="mt-1 text-sm font-medium leading-normal text-body">{text}</p>
    </div>
  )
}

/** Mobile: the When cards follow the pinned stage as a normal list (they don't fit beside the glass). */
function MobileWhen() {
  const ref = useRef<HTMLElement>(null)
  useSectionReveal(ref)
  return (
    <section ref={ref} aria-label={howTo.whenLabel} className="px-[6%] pb-16 pt-4" style={{ background: BG_TO }}>
      <div className="flex flex-col gap-3">
        {howTo.when.map((w, i) => (
          <div key={w.title} data-reveal="up" style={{ '--d': `${(i * 0.09).toFixed(2)}s` } as CSSProperties}>
            <WhenCard title={w.title} text={w.text} />
          </div>
        ))}
      </div>
    </section>
  )
}
