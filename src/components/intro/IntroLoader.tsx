import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { emitIntro, getLenis, markIntroSeen } from '../../animations'
import { assets, site } from '../../content/site'
import './intro.css'
import { Img } from '../ui/Img'

/**
 * Intro loader — "Botanical Swirl" (DESIGN_SPEC.md §3a, Intro_BotanicalSwirl_v2).
 * A fixed overlay above the real page, which renders (and loads) underneath.
 * Ingredient chips swirl into a cocoa vortex → word flashes → splash + logo pop →
 * the hero is revealed through a circular iris while the logo mark flies to the
 * exact header logo position. Mobile runs the same timeline at ~0.68× (≈3 s).
 * Rendered only when introWillPlay (not with reduced motion, once per session).
 */

type Phase = 'start' | 'swirl' | 'logo' | 'reveal' | 'travel' | 'done'

/** Milliseconds from start, at desktop speed (×k on mobile). */
const T = { swirl: 120, words: [380, 740, 1100, 1460], logo: 1950, reveal: 3300, travel: 3360, done: 4450 }
const MARK_H = 150 // intro logo mark height (px) on desktop
/** Mobile mark stays smaller than the hero headline, which is the LCP element on mobile. */
const MARK_H_MOBILE = 96
/** Average centre colour of each chip image (same order as site.intro.chips) for the blurred trails. */
const GHOST_TINTS = ['#76801C', '#777D19', '#8FA032', '#A76E2E', '#8D7239', '#7D4621', '#766C27', '#DEB97E']

const { intro } = site

function chipTransforms(count: number, radius: number) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + 0.3
    const r = radius * (1 + (i % 2) * (90 / 560))
    return `translate(${(Math.cos(a) * r).toFixed(0)}px, ${(Math.sin(a) * r * 0.62).toFixed(0)}px) rotate(-160deg) scale(1.05)`
  })
}

const drops = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2 + 0.2
  const d = 150 + (i % 4) * 45
  const s = 6 + (i % 3) * 4
  return {
    width: s,
    height: s,
    background: i % 3 === 0 ? '#C9962B' : 'radial-gradient(circle at 35% 30%, #E3B07A, #6B3519 70%)',
    '--tx': `${(Math.cos(a) * d).toFixed(0)}px`,
    '--ty': `${(Math.sin(a) * d).toFixed(0)}px`,
    animationDelay: `calc(${(i % 2) * 0.05}s * var(--k))`,
  } as CSSProperties
})

export function IntroLoader() {
  const [phase, setPhase] = useState<Phase>('start')
  const [word, setWord] = useState(-1)
  const [travel, setTravel] = useState<{ x: number; y: number; s: number } | null>(null)
  const timers = useRef<number[]>([])

  // Measured once on mount — viewport-relative sizes for the swirl.
  const [geo] = useState(() => {
    const vw = innerWidth
    const vh = innerHeight
    const mobile = vw < 768
    const s = Math.min(1, Math.max(0.42, vw / 1440))
    return {
      vw,
      vh,
      k: mobile ? 0.68 : 1,
      chip: Math.round(112 * Math.max(s, 0.62)),
      radius: 560 * Math.max(s, 0.6),
      markH: mobile ? MARK_H_MOBILE : MARK_H,
      iris: Math.ceil(Math.hypot(vw, vh) * 1.06),
    }
  })
  const { k } = geo

  useEffect(() => {
    markIntroSeen()
    lockPage(true)
    scrollTo(0, 0)

    const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms * k))
    later(() => setPhase('swirl'), T.swirl)
    T.words.forEach((ms, i) => later(() => setWord(i), ms))
    later(() => {
      setWord(-1)
      setPhase('logo')
    }, T.logo)
    later(() => {
      setPhase('reveal')
      emitIntro('reveal')
    }, T.reveal)
    later(() => {
      setTravel(measureHeaderMark(geo.markH, geo.vw, geo.vh))
      setPhase('travel')
    }, T.travel)
    later(() => setPhase('done'), T.done)

    const list = timers.current
    return () => {
      list.forEach(clearTimeout)
      timers.current = []
      lockPage(false)
    }
  }, [geo, k])

  // Finished naturally or via Skip.
  useEffect(() => {
    if (phase !== 'done') return
    timers.current.forEach(clearTimeout)
    lockPage(false)
    emitIntro('done')
  }, [phase])

  if (phase === 'done') return null

  const skip = () => setPhase('done')

  const gathering = phase !== 'start'
  const logoOn = phase === 'logo' || phase === 'reveal' || phase === 'travel'
  const textHidden = phase === 'reveal' || phase === 'travel'
  const outs = chipTransforms(intro.chips.length, geo.radius)

  const chip = (ghost: boolean) =>
    intro.chips.map((src, i) => {
      const delay = i * 0.06 + (ghost ? 0.12 : 0)
      const style: CSSProperties = {
        width: geo.chip,
        height: geo.chip,
        margin: `-${geo.chip / 2}px 0 0 -${geo.chip / 2}px`,
        transform: gathering ? 'translate(0px, 0px) rotate(0deg) scale(.12)' : outs[i],
        opacity: gathering ? 0 : ghost ? 0.4 : 1,
        transition: gathering
          ? `transform ${(ghost ? 1.75 : 1.6) * k}s cubic-bezier(.6,0,.3,1) ${delay * k}s, opacity ${(ghost ? 0.9 : 0.4) * k}s ease-in ${((ghost ? 0.7 : 1.25) + i * 0.06) * k}s`
          : 'none',
      }
      if (ghost) {
        // Blurred trail: a soft disc in the ingredient's average colour. Not an <Img>, so it can't
        // become the LCP element (blur + rotation inflate its painted box beyond the hero text on mobile).
        return (
          <span
            key={'g' + i}
            aria-hidden="true"
            className="absolute left-0 top-0 rounded-full"
            style={{
              ...style,
              background: `radial-gradient(circle at 45% 40%, ${GHOST_TINTS[i % GHOST_TINTS.length]}, ${GHOST_TINTS[i % GHOST_TINTS.length]}cc 60%, ${GHOST_TINTS[i % GHOST_TINTS.length]}00 72%)`,
              filter: 'blur(7px)',
            }}
          />
        )
      }
      return (
        <Img
          key={'c' + i}
          src={src}
          alt=""
          className="absolute left-0 top-0 max-w-none rounded-full"
          style={{ ...style, boxShadow: '0 0 0 2px rgba(201,150,43,.55), 0 12px 26px rgba(74,36,22,.24)' }}
          draggable={false}
        />
      )
    })

  const markTransform = travel
    ? `translate(-50%, -50%) translate(${travel.x}px, ${travel.y}px) scale(${travel.s})`
    : 'translate(-50%, -50%)'

  return (
    <div className="fixed inset-0 z-[90] overflow-hidden font-sans" style={{ '--k': k } as CSSProperties}>
      {/* Background — the iris opens a hole in it, revealing the real page */}
      <div
        aria-hidden="true"
        className="intro-bg absolute inset-0"
        style={{ '--iris': phase === 'travel' ? `${geo.iris}px` : '0px' } as CSSProperties}
      >
        <div
          className="absolute left-1/2 top-[42%] size-[600px] -ml-[300px] -mt-[300px] rounded-full"
          style={{
            background: 'radial-gradient(closest-side, rgba(233,196,106,.42), rgba(233,196,106,0))',
            animation: 'intro-glowPulse 2.4s ease-in-out infinite',
            opacity: textHidden ? 0 : undefined,
          }}
        />
        {[
          ['22%', '70%', 6, 'rgba(150,100,60,.35)', '3s .2s'],
          ['76%', '64%', 5, 'rgba(150,100,60,.35)', '3.4s 1s'],
          ['61%', '78%', 4, 'rgba(201,150,43,.5)', '2.8s .6s'],
          ['35%', '82%', 5, 'rgba(201,150,43,.5)', '3.2s 1.4s'],
        ].map(([left, top, s, bg, anim]) => (
          <span
            key={`${left}${top}`}
            className="absolute rounded-full"
            style={{ left, top, width: s, height: s, background: bg as string, animation: `intro-drift ${anim} ease-out infinite` }}
          />
        ))}
      </div>

      <div role="status" aria-label={intro.loadingLabel} className="pointer-events-none absolute inset-0">
        {/* Cocoa vortex */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-[42%] size-[280px] -ml-[140px] -mt-[140px]"
          style={{
            transform: `scale(${phase === 'swirl' ? 1 : 0.0001})`,
            opacity: phase === 'swirl' ? 1 : 0,
            transition: `transform ${1.7 * k}s cubic-bezier(.5,0,.3,1), opacity ${0.3 * k}s`,
          }}
        >
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background: 'conic-gradient(from 0deg, #4A2416, #8A4824, #D9A066, #6B3519, #3A1B0E, #9C5A2E, #4A2416)',
              WebkitMaskImage: 'radial-gradient(circle, #000 34%, rgba(0,0,0,.65) 52%, rgba(0,0,0,0) 70%)',
              maskImage: 'radial-gradient(circle, #000 34%, rgba(0,0,0,.65) 52%, rgba(0,0,0,0) 70%)',
              animation: 'intro-spin .9s linear infinite',
              filter: 'blur(1.5px)',
            }}
          />
          <div
            className="absolute inset-[22%] rounded-full"
            style={{
              background:
                'radial-gradient(circle at 38% 32%, rgba(255,226,190,.55), rgba(255,226,190,0) 40%), radial-gradient(circle, #6B3519, #3A1B0E)',
            }}
          />
        </div>

        {/* Ingredient chips + blurred ghost trails, rotating 240° as a group */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-[42%] size-0"
          style={{
            transform: `rotate(${gathering ? 240 : 0}deg)`,
            transition: `transform ${1.9 * k}s cubic-bezier(.55,0,.25,1)`,
          }}
        >
          {chip(true)}
          {chip(false)}
        </div>

        {/* Word flashes */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 text-center font-display text-[clamp(30px,6vw,40px)] font-bold italic text-brown"
          style={{ top: 'calc(42% + 168px)' }}
        >
          {intro.words.map(
            (w, i) =>
              word === i && (
                <span key={w.word} className="inline-block" style={{ animation: `intro-wordOut ${0.36 * k}s both` }}>
                  {Array.from(w.word).map((ch, j) => (
                    <span key={j} className="intro-ch" style={{ animationDelay: `${j * 0.022 * k}s` }}>
                      {ch === ' ' ? ' ' : ch}
                    </span>
                  ))}
                  <span className="mt-1.5 block font-sans text-[11px] font-bold not-italic tracking-[.3em] text-gold-text">
                    {w.note}
                  </span>
                </span>
              ),
          )}
        </div>

        {logoOn && (
          <>
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-[42%] size-[280px] rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(107,53,25,0) 40%, rgba(107,53,25,.55) 55%, rgba(107,53,25,0) 70%)',
                animation: `intro-splash ${0.9 * k}s cubic-bezier(.2,.7,.3,1) both`,
              }}
            />
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-[42%] size-[240px] rounded-full border-2 border-gold"
              style={{ animation: `intro-ring ${1.1 * k}s ${0.1 * k}s ease-out both` }}
            />
            <div aria-hidden="true" className="absolute left-1/2 top-[42%] size-0">
              {drops.map((style, i) => (
                <span
                  key={i}
                  className="absolute left-0 top-0 rounded-full"
                  style={{ ...style, animation: `intro-fly ${0.95 * k}s cubic-bezier(.2,.7,.3,1) both` }}
                />
              ))}
            </div>
            <div
              className="absolute inset-x-0 px-4 text-center"
              style={{
                top: `calc(42% + ${geo.markH * 0.68}px)`,
                opacity: textHidden ? 0 : 1,
                transition: `opacity ${0.35 * k}s`,
              }}
            >
              <Img
                src={assets.wordmark}
                alt={site.brand.name}
                className="mx-auto h-[clamp(40px,10vw,56px)] w-auto"
                style={{ animation: `intro-fadeUp ${0.6 * k}s ${0.2 * k}s both` }}
              />
              <p
                className="mt-3 text-[13px] font-bold uppercase tracking-[.3em] text-gold-text"
                style={{ animation: `intro-fadeUp ${0.6 * k}s ${0.35 * k}s both` }}
              >
                {intro.tagline}
              </p>
              <p
                className="mt-3.5 font-display text-[22px] font-semibold italic text-brown"
                style={{ animation: `intro-fadeUp ${0.6 * k}s ${0.55 * k}s both` }}
              >
                {intro.promise}
              </p>
            </div>
          </>
        )}

        {/* Logo mark — pops, then flies to the header logo */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-[42%]"
          style={{ transform: markTransform, transition: `transform ${1 * k}s cubic-bezier(.7,0,.25,1)` }}
        >
          {logoOn && (
            <div
              className="relative"
              style={{ animation: `intro-logoPop ${0.8 * k}s cubic-bezier(.34,1.56,.64,1) both` }}
            >
              <Img
                src={assets.logoMark}
                alt=""
                className="block w-auto max-w-none"
                style={{ height: geo.markH, filter: 'drop-shadow(0 12px 20px rgba(74,36,22,.25))' }}
              />
              {/* Sheen, masked to the logo's own alpha so it only shines on the mark */}
              <span
                className="absolute inset-0"
                style={{
                  WebkitMaskImage: `url(${assets.logoMark})`,
                  maskImage: `url(${assets.logoMark})`,
                  WebkitMaskSize: '100% 100%',
                  maskSize: '100% 100%',
                }}
              >
                <span
                  className="absolute inset-y-0 left-0 w-[30%]"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,248,225,.9), rgba(255,255,255,0))',
                    animation: `intro-sheen ${1 * k}s ${0.55 * k}s ease-in-out both`,
                  }}
                />
              </span>
            </div>
          )}
        </div>

        {/* Gold progress bar */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[3px] bg-gold/15"
          style={{ opacity: textHidden ? 0 : 1, transition: 'opacity .3s' }}
        >
          <div
            className="h-full origin-left bg-[linear-gradient(90deg,#C9962B,#E9C46A)]"
            style={{ animation: `intro-bar ${3.2 * k}s cubic-bezier(.4,0,.2,1) both` }}
          />
        </div>
      </div>

      {phase !== 'travel' && (
        <button
          type="button"
          onClick={skip}
          className="absolute right-4 top-4 z-10 cursor-pointer rounded-full border-[1.5px] border-brown/50 bg-transparent px-4 py-[9px] text-xs font-bold tracking-[.08em] text-brown hover:bg-brown hover:text-btn-text md:right-6 md:top-6"
        >
          {intro.skip}
        </button>
      )}
    </div>
  )
}

/** Scroll lock + inert page while the intro covers it. */
function lockPage(lock: boolean) {
  document.documentElement.classList.toggle('is-loading', lock)
  document.querySelector('[data-page]')?.toggleAttribute('inert', lock)
  if (lock) getLenis()?.stop()
  else getLenis()?.start()
}

/** Where the intro mark must go (relative to its start at 50% / 42%) to sit exactly on the header logo. */
function measureHeaderMark(markH: number, vw: number, vh: number) {
  const el = document.querySelector<HTMLElement>('[data-header-mark]')
  const r = el?.getBoundingClientRect()
  if (!r || r.height === 0 || r.bottom < 0) {
    // Design fallback: left calc(6% + 38px), top 48px, scale .347
    return { x: vw * 0.06 + 38 - vw / 2, y: 48 - vh * 0.42, s: 52 / markH }
  }
  return { x: r.left + r.width / 2 - vw / 2, y: r.top + r.height / 2 - vh * 0.42, s: r.height / markH }
}
