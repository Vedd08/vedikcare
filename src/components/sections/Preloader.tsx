import { useRef, useState } from 'react'
import { CONDITIONS, DRAW, getLenis, gsap, markIntroDone, useGSAP } from '../../animations'
import { Logo } from '../ui/Logo'

/**
 * 1.2 s preloader: logo fades in → gold ring draws → curtain wipes up.
 * Skipped entirely with prefers-reduced-motion.
 */
export function Preloader() {
  const ref = useRef<HTMLDivElement>(null)
  const [gone, setGone] = useState(false)

  useGSAP(
    () => {
      const root = document.documentElement
      if (matchMedia(CONDITIONS.reduceMotion).matches) {
        markIntroDone()
        setGone(true)
        return
      }
      root.classList.add('is-loading')
      const finish = () => {
        root.classList.remove('is-loading')
        getLenis()?.start()
      }
      gsap
        .timeline({
          defaults: { ease: 'power3.out' },
          onComplete: () => {
            finish()
            setGone(true)
          },
        })
        .from('[data-pl-logo]', { autoAlpha: 0, scale: 0.9, duration: 0.35 })
        .fromTo('[data-pl-ring]', { attr: { 'stroke-dashoffset': 1 } }, { ...DRAW, duration: 0.6, ease: 'power3.inOut' }, 0.1)
        .to('[data-pl-inner]', { autoAlpha: 0, y: -24, duration: 0.25, ease: 'power2.in' }, 0.7)
        .to(ref.current, { yPercent: -100, duration: 0.5, ease: 'expo.inOut' }, 0.7)
        .add(markIntroDone, 0.82)
        // Mobile: same sequence, shorter (≈0.75 s) so content paints sooner.
        .timeScale(matchMedia(CONDITIONS.isMobile).matches ? 1.6 : 1)
      return finish
    },
    { scope: ref },
  )

  if (gone) return null

  return (
    <div ref={ref} aria-hidden className="fixed inset-0 z-[100] grid place-items-center bg-cocoa-deep">
      <div data-pl-inner className="relative grid size-52 place-items-center">
        <svg viewBox="0 0 200 200" className="absolute inset-0 size-full -rotate-90">
          <circle cx="100" cy="100" r="96" fill="none" stroke="rgba(201,150,43,0.18)" strokeWidth="1" />
          <circle
            data-pl-ring
            cx="100"
            cy="100"
            r="96"
            fill="none"
            stroke="#C9962B"
            strokeWidth="1.5"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset="1"
          />
        </svg>
        <div data-pl-logo>
          <Logo tone="light" className="!h-12" />
        </div>
      </div>
      <span className="absolute inset-x-0 bottom-0 h-[2px] bg-gold" />
    </div>
  )
}
