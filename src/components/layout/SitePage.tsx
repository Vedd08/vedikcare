import { useEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { Footer } from '../sections/Footer'
import { StickyHeader } from './StickyHeader'
import '../pages/pages.css'

/**
 * Layout for the content pages (About, Shop, Contact): the sticky bar, the page, the footer.
 * Native scrolling (Lenis belongs to the homepage). "/shop#faq"-style links land on their
 * section once the page has laid out; #top is the page itself (the footer's "Back to top").
 */
export function SitePage({ children }: { children: ReactNode }) {
  const { hash } = useLocation()

  useEffect(() => {
    if (hash.length < 2) return
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        try {
          document.querySelector(hash)?.scrollIntoView()
        } catch {
          /* not a valid selector — stay at the top */
        }
      })
    })
    return () => cancelAnimationFrame(raf)
  }, [hash])

  return (
    <div id="top" data-page className="site-page relative min-h-svh bg-cream text-ink">
      <a
        href="#main"
        className="sr-only z-[110] rounded-full bg-brown px-5 py-3 text-btn-text focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <StickyHeader alwaysVisible />
      <main id="main">{children}</main>
      <Footer />
    </div>
  )
}
