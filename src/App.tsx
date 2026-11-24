import { introWillPlay, SmoothScroll } from './animations'
import { IntroLoader } from './components/intro/IntroLoader'
import { Grain } from './components/ui/Grain'

export default function App() {
  return (
    <SmoothScroll>
      {introWillPlay && <IntroLoader />}
      <div data-page>
        <a
          href="#main"
          className="sr-only z-[110] rounded-full bg-brown px-5 py-3 text-btn-text focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <main id="main" className="min-h-screen" />
      </div>
      <Grain />
    </SmoothScroll>
  )
}
