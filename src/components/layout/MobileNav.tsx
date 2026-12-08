import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router'
import { getLenis } from '../../animations'
import { site } from '../../content/site'
import { useGo } from '../../lib/useSiteNav'

const links = [...site.nav, site.trackOrder]

/**
 * Menu button + full-screen menu for narrow screens (below 1024px, where the header nav is
 * hidden). The menu is portalled to <body>: the sticky header's backdrop blur would otherwise
 * become the containing block of a fixed element and squash it into the 72px bar.
 */
export function MobileNav({ className = '' }: { className?: string }) {
  // The page the menu was opened on: navigating anywhere (a link, the browser's Back) closes it.
  const [openOn, setOpenOn] = useState<string | null>(null)
  // The menu starts under the header, wherever it is (the offer banner can push it down).
  const [menuTop, setMenuTop] = useState(76)
  const menuRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const go = useGo()
  const { pathname } = useLocation()
  const open = openOn === pathname
  const close = () => setOpenOn(null)

  useEffect(() => {
    if (!open) return
    getLenis()?.stop()
    document.documentElement.style.overflow = 'hidden'
    menuRef.current?.querySelector<HTMLElement>('a')?.focus()
    const toggle = toggleRef.current
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenOn(null)
    window.addEventListener('keydown', onKey)
    return () => {
      getLenis()?.start()
      document.documentElement.style.overflow = ''
      window.removeEventListener('keydown', onKey)
      toggle?.focus({ preventScroll: true })
    }
  }, [open])

  /** Close first (scrolling is locked while open), then navigate on the next frame. */
  const follow = (e: MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    close()
    requestAnimationFrame(() => go(href))
  }

  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        className={`relative grid size-11 cursor-pointer place-items-center rounded-full border border-brown/25 bg-transparent ${className}`}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => {
          const bottom = toggleRef.current?.closest('header')?.getBoundingClientRect().bottom
          if (bottom) setMenuTop(Math.max(0, Math.round(bottom) + 8))
          setOpenOn(open ? null : pathname)
        }}
      >
        <span className={`absolute h-[1.5px] w-5 bg-brown transition-transform duration-300 ${open ? 'rotate-45' : '-translate-y-1'}`} />
        <span className={`absolute h-[1.5px] w-5 bg-brown transition-transform duration-300 ${open ? '-rotate-45' : 'translate-y-1'}`} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            id="mobile-menu"
            style={{ top: menuTop }}
            className="fixed inset-x-0 bottom-0 z-50 flex flex-col justify-between gap-8 overflow-y-auto bg-cream px-[6%] pb-10 pt-6"
          >
            <nav aria-label="Menu">
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {links.map((l) => (
                  <li key={l.label}>
                    <a
                      href={l.href.startsWith('#') && pathname !== '/' ? `/${l.href}` : l.href}
                      aria-current={l.href === pathname ? 'page' : undefined}
                      onClick={(e) => follow(e, l.href)}
                      className="block py-1.5 font-display text-[clamp(30px,8vw,40px)] font-bold text-ink no-underline aria-[current=page]:italic aria-[current=page]:text-choc-accent"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <a
              href={site.navCta.href}
              onClick={(e) => follow(e, site.navCta.href)}
              className="inline-flex w-full items-center justify-center rounded-full bg-brown px-[30px] py-[17px] text-base font-bold text-btn-text no-underline hover:bg-cocoa-deep"
            >
              {site.navCta.label}
            </a>
          </div>,
          document.body,
        )}
    </>
  )
}
