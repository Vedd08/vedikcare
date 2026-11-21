import { SmoothScroll } from './animations'
import { Header } from './components/sections/Header'
import { Hero } from './components/sections/Hero'
import { HowToUse } from './components/sections/HowToUse'
import { Marquee } from './components/sections/Marquee'
import { WhenToUse } from './components/sections/WhenToUse'
import { Nutrition } from './components/sections/Nutrition'
import { OneSachet } from './components/sections/OneSachet'
import { WhatsInside } from './components/sections/WhatsInside'
import { WhoItsFor } from './components/sections/WhoItsFor'
import { Preloader } from './components/sections/Preloader'
import { Cursor } from './components/ui/Cursor'
import { Grain } from './components/ui/Grain'

export default function App() {
  return (
    <SmoothScroll>
      <a
        href="#main"
        className="sr-only z-[110] rounded-full bg-cocoa px-5 py-3 text-cream focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Preloader />
      <Header />
      <main id="main">
        <Hero />
        <Marquee />
        <OneSachet />
        <WhatsInside />
        <Nutrition />
        <WhoItsFor />
        <HowToUse />
        <WhenToUse />
        <div className="h-[150vh] bg-cream" />
      </main>
      <Cursor />
      <Grain />
    </SmoothScroll>
  )
}
