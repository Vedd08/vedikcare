import { useEffect, useState } from 'react'
import { site } from '../../content/site'
import { selectCount, useCart } from '../../store/cart'
import { useUi } from '../../store/ui'
import { ButtonLink } from '../ui/Button'
import { Logo } from '../ui/Logo'
import { SiteLink } from '../ui/SiteLink'
import { TruckIcon } from '../ui/TruckIcon'
import { MobileNav } from './MobileNav'

/** Cart icon button with the count badge (re-pops whenever the count changes). */
export function CartButton() {
  const count = useCart(selectCount)
  const openCart = useUi((s) => s.openCart)
  return (
    <button
      type="button"
      onClick={openCart}
      aria-label={`Open cart, ${count} ${count === 1 ? 'item' : 'items'}`}
      data-cart-button
      className="relative flex size-[46px] cursor-pointer items-center justify-center rounded-full border-[1.5px] border-brown/35 bg-card transition-colors hover:bg-[#F3E3C8]"
    >
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4A2416" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0" />
      </svg>
      {count > 0 && (
        <span
          key={count}
          aria-hidden="true"
          className="absolute -right-1 -top-1 h-5 min-w-5 rounded-full bg-gold px-[5px] text-center text-[11px] font-extrabold leading-5 text-cocoa-deep"
          style={{ animation: 'cart-pop .4s both' }}
        >
          {count}
        </span>
      )}
    </button>
  )
}

/**
 * Compact sticky bar (CartDrawer.dc.html). On the homepage it slides in once the hero
 * has scrolled away; elsewhere pass `alwaysVisible`. While hidden it is inert (not tabbable).
 */
export function StickyHeader({ alwaysVisible = false }: { alwaysVisible?: boolean }) {
  const [visible, setVisible] = useState(alwaysVisible)

  useEffect(() => {
    if (alwaysVisible) return
    const hero = document.getElementById('top')
    if (!hero) return
    // A scroll check rather than an IntersectionObserver: a jump straight to a lower section
    // never "crosses" the hero, so an observer would not fire.
    let raf = 0
    const check = () => {
      raf = 0
      setVisible(hero.getBoundingClientRect().bottom <= 72)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check)
    }
    check()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [alwaysVisible])

  return (
    <header
      className={`${alwaysVisible ? 'sticky' : 'fixed'} inset-x-0 top-0 z-40 h-[72px] border-b border-gold/25 bg-[rgba(246,238,228,.88)] backdrop-blur-[14px] transition-transform duration-[450ms] ease-expo`}
      style={{ transform: visible ? 'none' : 'translateY(-100%)' }}
      inert={!visible}
      aria-hidden={!visible || undefined}
    >
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-[6%] sm:gap-6">
        <SiteLink href={alwaysVisible ? '/' : '#top'} aria-label={`${site.brand.name} home`} className="flex items-center no-underline">
          <Logo markClass="h-[38px]" wordClass="h-[21px]" />
        </SiteLink>
        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="m-0 flex list-none gap-[34px] p-0">
            {site.nav.map((l) => (
              <li key={l.href}>
                <SiteLink
                  href={l.href}
                  className="relative text-sm font-semibold text-body no-underline hover:text-cocoa-deep aria-[current=page]:text-cocoa-deep aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-0 aria-[current=page]:after:-bottom-1.5 aria-[current=page]:after:h-0.5 aria-[current=page]:after:rounded-full aria-[current=page]:after:bg-gold"
                >
                  {l.label}
                </SiteLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          <SiteLink href={site.trackOrder.href} className="hidden items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-body no-underline hover:text-cocoa-deep md:flex">
            <TruckIcon />
            {site.trackOrder.label}
          </SiteLink>
          <CartButton />
          <ButtonLink href={site.navCta.href} size="sm" className="!px-[22px] !py-3 max-sm:hidden">
            {site.navCta.label}
          </ButtonLink>
          <MobileNav className="lg:hidden" />
        </div>
      </div>
    </header>
  )
}
