import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { countUp, prefersReducedMotion, useParallax } from '../../animations'
import { site } from '../../content/site'
import { ButtonLink } from '../ui/Button'
import { Swoosh } from '../ui/Swoosh'
import { MarqueeBand } from './MarqueeBand'
import { TearStage } from './TearStage'
import { useTearSequence } from './useTearSequence'
import './hero.css'

const { hero } = site
const d = (s: number) => ({ '--d': `${s}s` }) as CSSProperties

/**
 * Hero (HeroA_TearAndPour) + brown marquee band.
 * The entrance (eyebrow tracking, line rise, swoosh,
 * fades, stat count-up) starts when the hero is in view; until then the animated
 * parts wait in their start state (.hero-pre). Reduced motion: no entrance.
 */
export function Hero() {
  const root = useRef<HTMLElement>(null)
  const statsRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [go, setGo] = useState(prefersReducedMotion)
  const [paused, setPaused] = useState(false)
  const { phase, tear, reset, markTouched } = useTearSequence({ autoPlay: !prefersReducedMotion(), stageRef })
  // As the hero scrolls away the copy rises faster than the page and fades (depth against the stage).
  useParallax(root)

  // Entrance once a fifth of the hero is on screen.
  useEffect(() => {
    const el = root.current
    if (!el || go) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setGo(true), { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [go])

  // Stat count-up: 1.1 s after the entrance starts, 1.2 s, cubic ease-out.
  useLayoutEffect(() => {
    if (!go || !statsRef.current) return
    const reduce = prefersReducedMotion()
    const tweens = [...statsRef.current.querySelectorAll<HTMLElement>('[data-count]')].map((el) =>
      countUp(el, Number(el.dataset.count), { delay: 1.1, duration: 1.2, reduce }),
    )
    return () => tweens.forEach((t) => t?.kill())
  }, [go])

  // Pause the ambient loops while the hero is off-screen.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setPaused(!e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <section
      ref={root}
      id="top"
      aria-labelledby="hero-title"
      className={`hero-bg relative overflow-hidden text-ink ${go ? 'hero-go' : 'hero-pre'} ${paused ? 'hero-paused' : ''}`}
    >
      {/* Slow diagonal "window light" + grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-[20%] -top-[10%] bottom-0 left-[30%] max-md:hidden"
        style={{
          background: 'repeating-linear-gradient(115deg, rgba(0,0,0,0) 0 120px, rgba(140,98,60,.07) 120px 190px)',
          filter: 'blur(22px)',
          animation: 'hero-light 14s ease-in-out infinite',
        }}
      />
      <svg aria-hidden="true" width="100%" height="100%" className="pointer-events-none absolute inset-0 opacity-[.07]">
        <filter id="hero-grain">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#hero-grain)" />
      </svg>

      <div className="relative z-[2] mx-auto flex max-w-[1440px] flex-col items-center gap-6 px-[6%] pb-12 pt-[76px] md:min-h-[836px] md:flex-row md:pb-0 md:pt-[74px]">
        {/* Copy */}
        <div
          data-parallax="110"
          data-parallax-from="top"
          data-parallax-fade
          className="w-full pb-4 pt-8 md:max-w-[560px] md:flex-[1_1_420px] md:pb-[60px] md:pt-10"
        >
          <p className="hero-track eyebrow mb-[22px] text-gold-text">{hero.eyebrow}</p>
          <h1
            id="hero-title"
            className="m-0 font-display text-[clamp(44px,5.4vw,80px)] font-extrabold leading-[1.02] tracking-[-.01em] text-ink max-md:text-[clamp(44px,12.5vw,60px)]"
          >
            {hero.titleLines.map((l, i) => (
              <span key={l} className="hero-mask">
                <span style={d(0.15 + i * 0.15)}>{l}</span>
              </span>
            ))}
            <span className="hero-mask">
              <span className="hero-gloss font-bold italic" style={d(0.45)}>
                {hero.titleAccent}
              </span>
            </span>
          </h1>
          <Swoosh className="hero-swoosh ml-1 mt-1.5" />
          <p className="hero-fade mt-[22px] max-w-[430px] text-[17px] font-medium leading-[1.55] text-body md:text-[19px]" style={d(0.9)}>
            {hero.subline}
          </p>
          <div className="hero-fade mt-8 flex flex-wrap gap-3.5" style={d(1.05)}>
            <ButtonLink href={hero.primaryCta.href} className="hero-cta" data-glow={phase === 'reward'}>
              {hero.primaryCta.label}
            </ButtonLink>
            <ButtonLink href={hero.secondaryCta.href} variant="secondary">
              {hero.secondaryCta.label}
            </ButtonLink>
          </div>
          <div ref={statsRef} className="hero-fade mt-11 flex" style={d(1.2)}>
            {hero.stats.map((s, i) => (
              <div
                key={s.label}
                className={
                  i === 0 ? 'pr-5 md:pr-7' : i === 1 ? 'border-l border-gold px-5 md:px-7' : 'border-l border-gold pl-5 md:pl-7'
                }
              >
                <div className="text-[28px] font-extrabold text-ink md:text-[34px]">
                  <span data-count={s.value}>{s.value}</span>
                  {s.unit}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-muted">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <TearStage phase={phase} tear={tear} reset={reset} markTouched={markTouched} stageRef={stageRef} />
      </div>

      <MarqueeBand />
    </section>
  )
}
