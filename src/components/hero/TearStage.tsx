import { useEffect, useId, useRef, type CSSProperties, type MouseEvent, type PointerEvent, type RefObject } from 'react'
import { gsap, useMediaQuery } from '../../animations'
import { assets, site } from '../../content/site'
import type { TearPhase } from './useTearSequence'
import { Img } from '../ui/Img'

const { hero } = site
/** The sachet is above the fold on desktop only; on mobile it waits for first paint. */
const SACHET_DEFERRED = matchMedia('(max-width: 767.98px)').matches
const EASE_SACHET = 'cubic-bezier(.7,0,.2,1)'
const FLAP_SPRING = 'transform .4s cubic-bezier(.34,1.56,.64,1)'

const particles = Array.from({ length: 26 }, (_, i) => {
  const s = 2 + ((i * 37) % 5) * 0.8
  return {
    left: `${(i * 29) % 100}%`,
    width: s,
    height: s,
    '--dx': `${((i * 53) % 21) - 10}px`,
    animationDelay: `${(i * 0.043).toFixed(2)}s`,
    opacity: 0.9,
  } as CSSProperties
})

const orbitChips = hero.orbit.map((c) => {
  const r = (c.deg * Math.PI) / 180
  return { ...c, left: `${50 + 50 * Math.cos(r)}%`, top: `${50 + 50 * Math.sin(r)}%` }
})

/** Design positions; below 768px the pills sit in one row under the step word (`m*`) so none leave the screen. */
const rewardPos = [
  { left: '63%', top: '12%', ml: '0%', mt: '13%', delay: '.1s' },
  { left: '82%', top: '19%', ml: '33%', mt: '13%', delay: '.35s' },
  { left: '47%', top: '21%', ml: '68%', mt: '13%', delay: '.6s' },
]

type Props = {
  phase: TearPhase
  tear: () => void
  reset: () => void
  markTouched: () => void
  stageRef: RefObject<HTMLDivElement | null>
}

/**
 * The tear-and-pour stage (640×720 design box, everything in % so it scales).
 * Drag along the seal (|dx| ≥ 50% of 55% sachet width completes), click, or
 * Enter/Space. Touch: horizontal swipe tears, vertical swipe still scrolls.
 */
export function TearStage({ phase, tear, reset, markTouched, stageRef }: Props) {
  const idle = phase === 'idle'
  const pouring = phase === 'pour' || phase === 'fill'
  const filled = phase === 'fill' || phase === 'reward'
  const finePointer = useMediaQuery('(hover: hover) and (pointer: fine)')
  const coarse = useMediaQuery('(hover: none), (pointer: coarse)')

  const flapRef = useRef<HTMLImageElement>(null)
  const tiltRef = useRef<HTMLDivElement>(null)
  const tearBtnRef = useRef<HTMLButtonElement>(null)
  const againRef = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ x0: number; w: number; p: number } | null>(null)
  const moved = useRef(false)
  const viaKeyboard = useRef(false)
  const tiltTo = useRef<((v: number) => void) | null>(null)
  const stickerId = useId().replace(/:/g, '')

  useEffect(() => {
    const el = tiltRef.current
    if (!el) return
    tiltTo.current = gsap.quickTo(el, 'rotation', { duration: 0.5, ease: 'power2.out' })
    return () => {
      tiltTo.current = null
      gsap.killTweensOf(el)
    }
  }, [])

  useEffect(() => {
    if (!idle) tiltTo.current?.(0)
  }, [idle])

  // Keyboard users: keep focus on a sensible control through the sequence.
  useEffect(() => {
    if (!viaKeyboard.current) return
    if (phase === 'reward') againRef.current?.focus({ preventScroll: true })
    if (phase === 'idle') {
      tearBtnRef.current?.focus({ preventScroll: true })
      viaKeyboard.current = false
    }
  }, [phase])

  const setFlap = (p: number, transition: string) => {
    const el = flapRef.current
    if (!el) return
    el.style.transition = transition
    el.style.transform =
      p === 0 ? 'none' : `translate(${(-p * 6).toFixed(1)}%, ${(-p * 40).toFixed(1)}%) rotate(${(-p * 24).toFixed(1)}deg)`
  }

  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    markTouched()
    drag.current = { x0: e.clientX, w: e.currentTarget.getBoundingClientRect().width, p: 0 }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* not supported — fine */
    }
  }
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d) return
    d.p = Math.max(0, Math.min(1, Math.abs(d.x0 - e.clientX) / (d.w * 0.55)))
    setFlap(d.p, 'none')
  }
  const onUp = () => {
    const d = drag.current
    if (!d) return
    drag.current = null
    moved.current = d.p > 0.05
    if (d.p > 0.5) tear()
    else setFlap(0, FLAP_SPRING)
  }
  const onCancel = () => {
    drag.current = null
    setFlap(0, FLAP_SPRING)
  }
  const onClick = (e: MouseEvent) => {
    markTouched()
    if (moved.current) {
      moved.current = false
      return
    }
    viaKeyboard.current = e.detail === 0 // keyboard-activated clicks have detail 0
    tear()
  }

  const onStageMove = (e: MouseEvent<HTMLElement>) => {
    if (!idle || !finePointer) return
    const r = e.currentTarget.getBoundingClientRect()
    tiltTo.current?.(((e.clientX - r.left) / r.width - 0.5) * 8)
  }

  let sachetTransform = 'rotate(-3deg)'
  let sachetDur = '.5s'
  if (pouring) {
    sachetTransform = 'translate(26%, -86%) rotate(105deg) scale(.85)'
    sachetDur = '1s'
  } else if (phase === 'reward') {
    sachetTransform = 'translate(-6%, 2%) rotate(-4deg)'
    sachetDur = '1.1s'
  }

  const word = phase === 'tear' ? hero.stepWords.tear : pouring ? hero.stepWords.pour : phase === 'reward' ? hero.stepWords.crave : ''

  return (
    <section aria-label={hero.stageLabel} onMouseMove={onStageMove} className="flex w-full justify-center md:flex-[1_1_560px]">
      <div ref={stageRef} className="hero-stage relative aspect-[640/720] w-full max-w-[640px]">
        {/* Ingredient orbit — pulled into the glass on fill */}
        <div
          className="absolute left-[2%] top-[5%] z-0 h-[86%] w-[96%] origin-[70%_28%] max-md:left-[9%] max-md:top-[8%] max-md:h-[80%] max-md:w-[82%]"
          style={{
            transform: `scale(${phase === 'fill' ? 0.12 : 1})`,
            opacity: phase === 'fill' ? 0 : 1,
            transition: 'transform 1.4s cubic-bezier(.65,0,.35,1), opacity 1.2s',
          }}
        >
          <div
            className="absolute inset-0 rounded-full border-[1.5px] border-gold/35"
            style={{ animation: 'hero-spin 90s linear infinite' }}
          >
            {orbitChips.map((c) => (
              <div
                key={c.name}
                className="absolute w-[13%] -translate-x-1/2 -translate-y-1/2"
                style={{ left: c.left, top: c.top }}
              >
                <div style={{ animation: 'hero-spinRev 90s linear infinite' }}>
                  <Img
                    src={c.src}
                    alt=""
                    width={180}
                    height={180}
                    className="block h-auto w-full drop-shadow-[0_8px_12px_rgba(74,36,22,.18)]"
                    draggable={false}
                  />
                  <div className="hero-chip-label">{c.name}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          aria-hidden="true"
          className="absolute left-1/2 top-[18%] z-[1] h-[64%] w-[46%] rounded-full"
          style={{ background: 'radial-gradient(closest-side, rgba(150,90,50,.18), rgba(150,90,50,0))' }}
        />

        {/* Glass — the shake image is revealed bottom → top (transform-only mask) */}
        <figure className="absolute left-[52%] top-[22%] z-[2] m-0 w-[36%]">
          <Img
            src={assets.glassMilk}
            alt={hero.glassAlt}
            width={416}
            height={915}
            className="block h-auto w-full"
            draggable={false}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 overflow-hidden"
            style={{
              transform: filled ? 'translateY(0)' : 'translateY(100%)',
              transition: 'transform 2.6s cubic-bezier(.45,0,.2,1)',
            }}
          >
            <Img
              src={assets.glassShake}
              alt=""
              width={416}
              height={915}
              className="block h-auto w-full"
              style={{
                transform: filled ? 'translateY(0)' : 'translateY(-100%)',
                transition: 'transform 2.6s cubic-bezier(.45,0,.2,1)',
              }}
              draggable={false}
            />
          </div>
          <figcaption className="absolute inset-x-0 -bottom-2.5 text-center text-[11px] font-medium text-caption">
            {hero.servingSuggestion}
          </figcaption>
        </figure>

        {pouring && (
          <div aria-hidden="true" className="absolute left-[69.6%] top-[20%] z-[3] h-px w-[3%]">
            {particles.map((style, i) => (
              <span key={i} className="hero-particle" style={style} />
            ))}
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute left-[13%] top-[87%] z-[1] h-[4%] w-[40%] rounded-full"
          style={{
            background: 'radial-gradient(closest-side, rgba(60,35,18,.45), rgba(60,35,18,0))',
            animation: 'hero-shadowPulse 4s ease-in-out infinite',
            opacity: pouring ? 0 : 1,
            transition: 'opacity .8s',
          }}
        />

        {/* Sachet: torn body + flap */}
        <div
          className="absolute left-[14%] top-[34%] z-[4] w-[40%]"
          style={{ transform: sachetTransform, transition: `transform ${sachetDur} ${EASE_SACHET}` }}
        >
          <div ref={tiltRef}>
            <div style={{ animation: 'hero-bob 4s ease-in-out infinite' }} className="relative">
              <Img
                src={assets.sachetTornBody}
                deferred={SACHET_DEFERRED}
                fetchPriority="high"
                alt={hero.sachetAlt}
                width={620}
                height={908}
                className="block h-auto w-full drop-shadow-[0_18px_22px_rgba(74,36,22,.22)]"
                draggable={false}
              />
              <Img
                ref={flapRef}
                src={assets.sachetFlap}
                deferred={SACHET_DEFERRED}
                alt=""
                aria-hidden="true"
                width={620}
                height={74}
                className="absolute left-0 top-0 h-auto w-full origin-[0%_100%]"
                style={
                  idle
                    ? { transition: FLAP_SPRING }
                    : {
                        transform: 'translate(-30%, -320%) rotate(-42deg)',
                        opacity: 0,
                        transition: 'transform .9s cubic-bezier(.3,.6,.4,1), opacity .9s ease-in',
                      }
                }
                draggable={false}
              />
              {idle && (
                <>
                  <button
                    ref={tearBtnRef}
                    type="button"
                    aria-label={hero.tearLabel}
                    onPointerDown={onDown}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={onCancel}
                    onClick={onClick}
                    className="absolute -left-[4%] -top-[6%] h-[18%] w-[108%] cursor-grab touch-pan-y rounded-xl border-0 bg-transparent p-0 active:cursor-grabbing max-md:-top-[10%] max-md:h-[28%]"
                  >
                    <span className="hero-notch" />
                  </button>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-[40%] -top-[16%] flex items-center gap-2 whitespace-nowrap rounded-full border border-gold/50 bg-card px-3.5 py-2 text-xs font-bold text-brown shadow-[0_8px_20px_rgba(74,36,22,.12)]"
                    style={{ animation: 'hero-nudge 1.4s ease-in-out infinite' }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A2416" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M19 12H5" />
                      <path d="M11 6l-6 6 6 6" />
                    </svg>
                    {coarse ? hero.swipeHint : hero.dragHint}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Step word */}
        <div
          aria-live="polite"
          className="absolute left-1/2 top-[1%] z-[6] font-display text-[clamp(36px,4.4vw,64px)] font-bold italic text-[#9A6F1A]"
        >
          {word && (
            <span key={word} className="inline-block" style={{ animation: 'hero-wordIn .6s both' }}>
              {word}
            </span>
          )}
        </div>

        {phase === 'reward' && (
          <>
            {hero.reward.map((r, i) => (
              <div
                key={r.small}
                className="absolute left-(--l) top-(--t) z-[6] whitespace-nowrap rounded-full border border-gold/55 bg-card px-[18px] py-[9px] shadow-[0_10px_24px_rgba(74,36,22,.14)] max-md:left-(--ml) max-md:top-(--mt) max-md:px-3 max-md:py-1.5"
                style={{
                  ['--l' as string]: rewardPos[i].left,
                  ['--t' as string]: rewardPos[i].top,
                  ['--ml' as string]: rewardPos[i].ml,
                  ['--mt' as string]: rewardPos[i].mt,
                  animation: `hero-pop .7s ${rewardPos[i].delay} cubic-bezier(.34,1.56,.64,1) both`,
                }}
              >
                <div className="text-xl font-extrabold text-ink max-md:text-base">{r.big}</div>
                <div className="text-[11px] font-semibold tracking-[.08em] text-muted max-md:text-[9px]">{r.small}</div>
              </div>
            ))}
            <button
              ref={againRef}
              type="button"
              onClick={(e) => {
                viaKeyboard.current = e.detail === 0
                setFlap(0, 'none')
                reset()
              }}
              className="absolute left-[14%] top-[95%] z-[6] cursor-pointer border-0 bg-transparent px-1 py-2.5 text-[13px] font-bold text-brown"
              style={{ animation: 'hero-fadeUp .6s 1s both' }}
            >
              {hero.pourAgain}
            </button>
          </>
        )}

        {/* Gold sticker — "EK SACHET • POORA SWAAD •" */}
        <div
          aria-hidden="true"
          className="absolute -left-[3%] top-[70%] z-[6] flex aspect-square w-[17.5cqw] max-w-[112px] items-center justify-center rounded-full bg-gold shadow-[0_12px_26px_rgba(122,88,18,.3)]"
        >
          <svg viewBox="0 0 112 112" className="absolute inset-0 size-full" style={{ animation: 'hero-spin 18s linear infinite' }}>
            <defs>
              <path id={stickerId} d="M56 56 m-40 0 a40 40 0 1 1 80 0 a40 40 0 1 1 -80 0" />
            </defs>
            <text style={{ font: '700 10.5px Montserrat, sans-serif', letterSpacing: '.2em', fill: '#FFF6E2' }}>
              <textPath href={`#${stickerId}`}>{hero.sticker}</textPath>
            </text>
          </svg>
          <Img
            src={assets.logoMark}
            alt=""
            width={326}
            height={220}
            className="relative h-auto w-[36%] drop-shadow-[0_2px_2px_rgba(0,0,0,.2)]"
            draggable={false}
          />
        </div>
      </div>
    </section>
  )
}
