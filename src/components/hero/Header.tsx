import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { getLenis, introFired, onIntro, scrollToHash } from '../../animations'
import { site } from '../../content/site'
import { ButtonLink } from '../ui/Button'
import { Logo } from '../ui/Logo'

/**
 * Static header inside the hero, as approved (a compact sticky bar with a cart
 * icon comes with the cart/checkout phase). Below 1024px the nav collapses into
 * a full-screen menu.
 */
export function Header() {
  const [open, setOpen] = useState(false)
  const [markVisible, setMarkVisible] = useState(() => introFired('done'))
  const menuRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  // The intro's flying mark lands here — show ours once it is gone.
  useEffect(() => onIntro('done', () => setMarkVisible(true)), [])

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
          <Logo headerMark markHidden={!markVisible} markClass="h-10 md:h-[52px]" wordClass="h-[22px] md:h-7" />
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
            onClick={() => setOpen((o) => !o)}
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
          className="fixed inset-x-0 bottom-0 top-[76px] z-30 flex flex-col justify-between overflow-y-auto bg-cream px-[6%] pb-10 pt-6 lg:hidden"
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
          </ul>
          <ButtonLink href={site.navCta.href} onClick={(e) => go(e, site.navCta.href)} className="w-full">
            {site.navCta.label}
          </ButtonLink>
        </div>
      )}
    </header>
  )
}
