import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { getLenis, scrollToHash } from '../../animations'
import { site } from '../../content/site'
import { ButtonLink } from '../ui/Button'
import { SiteLink } from '../ui/SiteLink'
import { Logo } from '../ui/Logo'

/**
 * Static header at the top of the hero as approved (a compact sticky bar with a cart
 * icon comes with the cart/checkout phase). Below 1024px the nav collapses into
 * a full-screen menu.
 */
export function Header() {
  const [open, setOpen] = useState(false)
  // The menu starts under the header, wherever it is (the offer banner can push it down).
  const [menuTop, setMenuTop] = useState(76)
  const menuRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    getLenis()?.stop()
    document.documentElement.style.overflow = 'hidden'
    menuRef.current?.querySelector<HTMLElement>('a')?.focus()
    const toggle = toggleRef.current
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      getLenis()?.start()
      document.documentElement.style.overflow = ''
      window.removeEventListener('keydown', onKey)
      toggle?.focus({ preventScroll: true })
    }
  }, [open])

  const go = (e: MouseEvent, href: string) => {
    e.preventDefault()
    setOpen(false)
    requestAnimationFrame(() => scrollToHash(href))
  }

  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-6 px-[6%] pt-4 md:pt-[22px]">
        <a
          href="#top"
          onClick={(e) => go(e, '#top')}
          aria-label={`${site.brand.name} home`}
          className="flex items-center no-underline"
        >
          <Logo markClass="h-10 md:h-[52px]" wordClass="h-[22px] md:h-7" />
        </a>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="m-0 flex list-none gap-10 p-0">
            {site.nav.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={(e) => go(e, l.href)}
                  className="text-sm font-semibold text-body no-underline hover:text-cocoa-deep"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <SiteLink href={site.trackOrder.href} className="hidden items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-body no-underline hover:text-cocoa-deep md:flex">
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />
            </svg>
            {site.trackOrder.label}
          </SiteLink>
          <ButtonLink href={site.navCta.href} size="sm" className="max-sm:hidden">
            {site.navCta.label}
          </ButtonLink>
          <button
            ref={toggleRef}
            type="button"
            className="relative grid size-11 cursor-pointer place-items-center rounded-full border border-brown/25 bg-transparent lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => {
              const bottom = toggleRef.current?.closest('header')?.getBoundingClientRect().bottom
              if (bottom) setMenuTop(Math.max(0, Math.round(bottom) + 8))
              setOpen((o) => !o)
            }}
          >
            <span className={`absolute h-[1.5px] w-5 bg-brown transition-transform duration-300 ${open ? 'rotate-45' : '-translate-y-1'}`} />
            <span className={`absolute h-[1.5px] w-5 bg-brown transition-transform duration-300 ${open ? '-rotate-45' : 'translate-y-1'}`} />
          </button>
        </div>
      </div>

      {open && (
        <div
          ref={menuRef}
          id="mobile-menu"
          style={{ top: menuTop }}
          className="fixed inset-x-0 bottom-0 z-30 flex flex-col justify-between overflow-y-auto bg-cream px-[6%] pb-10 pt-6 lg:hidden"
        >
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {[...site.nav, { label: 'Shop', href: site.navCta.href }].map((l) => (
              <li key={l.label}>
                <a
                  href={l.href}
                  onClick={(e) => go(e, l.href)}
                  className="block py-2 font-display text-4xl font-bold text-ink no-underline"
                >
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <SiteLink href={site.trackOrder.href} onClick={() => setOpen(false)} className="block py-2 font-display text-4xl font-bold text-ink no-underline">
                {site.trackOrder.label}
              </SiteLink>
            </li>
          </ul>
          <ButtonLink href={site.navCta.href} onClick={(e) => go(e, site.navCta.href)} className="w-full">
            {site.navCta.label}
          </ButtonLink>
        </div>
      )}
    </header>
  )
}
