import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { CONDITIONS, getLenis, gsap, onIntro, scrollToHash, ScrollTrigger, useGSAP } from '../../animations'
import { site } from '../../content/site'
import { Logo } from '../ui/Logo'
import { MagneticButton } from '../ui/MagneticButton'

/** Sticky header: transparent over hero → cream blur bar; hides on scroll down, shows on scroll up. */
export function Header() {
  const ref = useRef<HTMLElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const openRef = useRef(open)
  useEffect(() => {
    openRef.current = open
  }, [open])

  useGSAP(
    () => {
      let hidden = false
      const reduce = matchMedia(CONDITIONS.reduceMotion).matches
      const nav = ref.current?.querySelector('nav')
      if (!reduce && nav) gsap.set(nav, { autoAlpha: 0, y: -16 })
      const offIntro = onIntro(() => {
        if (!reduce && nav) gsap.to(nav, { autoAlpha: 1, y: 0, duration: 1, delay: 0.35, ease: 'expo.out' })
      })
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: (self) => {
          const y = self.scroll()
          setScrolled(y > 40)
          const hide = !openRef.current && self.direction === 1 && y > 240
          if (hide !== hidden) {
            hidden = hide
            gsap.to(ref.current, {
              yPercent: hide ? -110 : 0,
              duration: hide ? 0.45 : 0.7,
              ease: hide ? 'power3.in' : 'expo.out',
              overwrite: true,
            })
          }
        },
      })
      return offIntro
    },
    { scope: ref },
  )

  // Mobile menu: lock scroll, animate links, close on Escape.
  useEffect(() => {
    if (!open) return
    getLenis()?.stop()
    document.documentElement.style.overflow = 'hidden'
    const links = menuRef.current?.querySelectorAll('[data-menu-item]')
    const tw =
      links &&
      // opacity (not autoAlpha) so links stay focusable while they animate in
      gsap.fromTo(links, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.06, duration: 0.8, ease: 'expo.out' })
    menuRef.current?.querySelector<HTMLElement>('a')?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      tw?.kill()
      getLenis()?.start()
      document.documentElement.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const go = (e: MouseEvent, href: string) => {
    e.preventDefault()
    setOpen(false)
    requestAnimationFrame(() => scrollToHash(href))
  }

  const solid = scrolled || open

  return (
    <header ref={ref} className="fixed inset-x-0 top-0 z-50">
      <div
        className={`transition-[background-color,box-shadow,backdrop-filter] duration-500 ${
          solid
            ? 'bg-cream/80 shadow-[0_1px_0_rgba(74,36,22,0.08)] backdrop-blur-xl'
            : 'bg-transparent'
        }`}
      >
        <nav
          aria-label="Primary"
          className="mx-auto flex h-18 max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-8 lg:h-20 lg:px-12"
        >
          <a href="#top" onClick={(e) => go(e, '#top')} aria-label={`${site.brand.name} — back to top`}>
            <Logo />
          </a>

          <ul className="hidden items-center gap-9 lg:flex">
            {site.nav.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={(e) => go(e, l.href)}
                  className="group relative py-2 text-[0.82rem] font-semibold tracking-wide text-cocoa"
                >
                  {l.label}
                  <span className="absolute inset-x-0 -bottom-0.5 h-px origin-right scale-x-0 bg-gold transition-transform duration-500 ease-expo-out group-hover:origin-left group-hover:scale-x-100" />
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-3">
            <MagneticButton
              href={site.navCta.href}
              size="sm"
              variant={solid ? 'solid' : 'gold'}
              className="hidden sm:inline-flex"
            >
              {site.navCta.label}
            </MagneticButton>
            <button
              type="button"
              className="relative grid size-11 place-items-center rounded-full border border-cocoa/20 lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((o) => !o)}
            >
              <span
                className={`absolute h-[1.5px] w-5 bg-cocoa transition-transform duration-500 ease-expo-out ${open ? 'rotate-45' : '-translate-y-1'}`}
              />
              <span
                className={`absolute h-[1.5px] w-5 bg-cocoa transition-transform duration-500 ease-expo-out ${open ? '-rotate-45' : 'translate-y-1'}`}
              />
            </button>
          </div>
        </nav>
      </div>

      {open && (
        <div
          ref={menuRef}
          id="mobile-menu"
          className="fixed inset-x-0 bottom-0 top-18 flex flex-col justify-between overflow-y-auto bg-cream px-5 pb-10 pt-8 sm:px-8 lg:hidden"
        >
          <ul className="flex flex-col gap-1">
            {site.nav.map((l) => (
              <li key={l.href} className="overflow-hidden">
                <a
                  data-menu-item
                  href={l.href}
                  onClick={(e) => go(e, l.href)}
                  className="block py-2 font-display text-5xl font-medium tracking-tight text-cocoa"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div data-menu-item>
            <MagneticButton href={site.navCta.href} onClick={() => setOpen(false)} size="lg" className="w-full" icon>
              {site.navCta.label}
            </MagneticButton>
          </div>
        </div>
      )}
    </header>
  )
}
