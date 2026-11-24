import { useEffect } from 'react'
import { introWillPlay, markFirstPaintSoon, SmoothScroll } from './animations'
import { Header } from './components/hero/Header'
import { Hero } from './components/hero/Hero'
import { HowToUse } from './components/howto/HowToUse'
import { IntroLoader } from './components/intro/IntroLoader'
import { Footer } from './components/sections/Footer'
import { SachetAdvantage } from './components/sections/SachetAdvantage'
import { Shop } from './components/sections/Shop'
import { WhatsInside } from './components/sections/WhatsInside'
import { Nutrition } from './components/sections/Nutrition'
import { WhyVedikCare } from './components/sections/WhyVedikCare'

export default function App() {
  useEffect(markFirstPaintSoon, [])
  return (
    <SmoothScroll>
      {introWillPlay && <IntroLoader />}
      <div data-page className="relative">
        <a
          href="#main"
          className="sr-only z-[110] rounded-full bg-brown px-5 py-3 text-btn-text focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <Header />
        <main id="main">
          <Hero />
          <SachetAdvantage />
          <WhatsInside />
          <Nutrition />
          <WhyVedikCare />
          <HowToUse />
          <Shop />
        </main>
        <Footer />
      </div>
    </SmoothScroll>
  )
}
