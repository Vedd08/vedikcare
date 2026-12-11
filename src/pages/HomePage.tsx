import { useEffect, useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { afterMotionSetup, getLenis, scrollToHash, ScrollTrigger, SmoothScroll } from '../animations'
import { Header } from '../components/hero/Header'
import { Hero } from '../components/hero/Hero'
import { HowToUse } from '../components/howto/HowToUse'
import { ScrollProgress } from '../components/layout/ScrollProgress'
import { OfferBanner } from '../components/offers/OfferBanner'
import { OffersSection } from '../components/offers/OffersSection'
import { StickyHeader } from '../components/layout/StickyHeader'
import { FlavourStrip } from '../components/sections/FlavourStrip'
import { Footer } from '../components/sections/Footer'
import { Nutrition } from '../components/sections/Nutrition'
import { SachetAdvantage } from '../components/sections/SachetAdvantage'
import { Shop } from '../components/sections/Shop'
import { WhatsInside } from '../components/sections/WhatsInside'
import { WhyVedikCare } from '../components/sections/WhyVedikCare'

/** Scroll position of the homepage when the visitor left it (restored on browser Back). */
let savedScrollY = 0

/**
 * The homepage ("/"). It owns Lenis and every ScrollTrigger: they are created when it mounts
 * and torn down when the visitor goes to /checkout etc., then rebuilt cleanly on return.
 * It opens with Hero A.
 */
export function HomePage() {
  const navType = useNavigationType()
  const { hash } = useLocation()

  // Start at the top before paint, unless we're going to restore or jump to a section.
  useLayoutEffect(() => {
    if (navType !== 'POP' && !hash) window.scrollTo(0, 0)
  }, [navType, hash])

  // Remember where the visitor is, continuously, and stop recording the moment the page is
  // being left (a layout-effect cleanup runs before the next page scrolls to the top).
  // Recording on scroll — not in the cleanup — keeps this correct under StrictMode too.
  useLayoutEffect(() => {
    let leaving = false
    let raf = 0
    const record = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        if (!leaving) savedScrollY = window.scrollY
      })
    }
    window.addEventListener('scroll', record, { passive: true })
    return () => {
      leaving = true
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', record)
    }
  }, [])

  useEffect(() => {
    // Read the target now, at mount: while the sections rebuild, the page may be scrolled by
    // layout changes, and the recorder above would otherwise overwrite the saved position.
    const restoreTo = navType === 'POP' ? savedScrollY : 0
    // Once every section's ScrollTriggers (and the How to Use pin) exist, go where the visitor expects.
    const cancel = afterMotionSetup(() => {
      // Recalculate first: pin spacers change the page height, and Lenis caches its scroll
      // limit (without resize() it would clamp the jump to the old, shorter page).
      ScrollTrigger.refresh()
      const lenis = getLenis()
      lenis?.resize()
      if (hash.length > 1 && document.querySelector(hash)) {
        scrollToHash(hash)
        return
      }
      window.scrollTo(0, restoreTo)
      lenis?.scrollTo(restoreTo, { immediate: true, force: true })
    })
    return () => {
      cancel()
      // Each section reverts its own triggers on unmount; this is the safety net so nothing
      // (e.g. the How to Use pin spacer) survives into /checkout.
      ScrollTrigger.getAll().forEach((t) => t.kill())
      ScrollTrigger.clearScrollMemory()
    }
  }, [navType, hash])

  return (
    <SmoothScroll>
      <div data-page className="relative">
        <a
          href="#main"
          className="sr-only z-[110] rounded-full bg-brown px-5 py-3 text-btn-text focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <ScrollProgress />
        <StickyHeader />
        <OfferBanner />
        <div className="relative">
          <Header />
          <main id="main">
            <Hero />
            <FlavourStrip />
            <SachetAdvantage />
            <WhatsInside />
            <Nutrition />
            <WhyVedikCare />
            <HowToUse />
            <OffersSection />
            <Shop />
          </main>
        </div>
        <Footer />
      </div>
    </SmoothScroll>
  )
}
