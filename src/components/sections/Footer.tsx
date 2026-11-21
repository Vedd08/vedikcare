import { useRef, type MouseEvent } from 'react'
import { gsap, scrollToHash, useMotion, useReveal } from '../../animations'
import { site } from '../../content/site'
import { MagneticButton } from '../ui/MagneticButton'

const { company, footer, brand } = site
const YEAR = new Date().getFullYear()

/** Cocoa footer: CTA, legal/FSSAI details, allergen + caution, giant wordmark revealing on scroll. */
export function Footer() {
  const root = useRef<HTMLElement>(null)
  useReveal(root, { selector: '[data-ft-reveal]', stagger: 0.08 })

  useMotion(root, (c) => {
    if (c.reduceMotion || !root.current) return
    const q = gsap.utils.selector(root)
    gsap.from(q('[data-wm-letter]'), {
      yPercent: 105,
      duration: 1.4,
      ease: 'expo.out',
      stagger: 0.05,
      scrollTrigger: { trigger: q('[data-wordmark]')[0], start: 'top 95%', once: true },
    })
  })

  const go = (e: MouseEvent, href: string) => {
    e.preventDefault()
    scrollToHash(href)
  }

  return (
    <footer ref={root} className="on-dark relative overflow-hidden bg-cocoa-deep text-cream">
      <div className="mx-auto max-w-[1440px] px-5 pt-24 sm:px-8 lg:px-12 lg:pt-32">
        {/* CTA */}
        <div data-ft-reveal className="flex flex-col items-start justify-between gap-8 border-b border-cream/10 pb-16 lg:flex-row lg:items-end">
          <p className="max-w-3xl font-display text-[clamp(2.6rem,6vw,5.6rem)] font-light leading-[0.95] tracking-tight">
            {footer.cta}
          </p>
          <MagneticButton href={site.navCta.href} variant="gold" size="lg" icon>
            {site.navCta.label}
          </MagneticButton>
        </div>

        {/* Details */}
        <div className="grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          {[company.marketedBy, company.manufacturedBy].map((co) => (
            <address key={co.title} data-ft-reveal className="not-italic lg:col-span-3">
              <p className="eyebrow text-gold">{co.title}</p>
              <p className="mt-4 font-display text-xl">{co.name}</p>
              <p className="mt-2 text-sm leading-relaxed text-cream/75">{co.address}</p>
              <p className="mt-3 text-sm text-cream/75">
                FSSAI Lic. No. <span className="font-semibold text-cream tabular-nums">{co.fssai}</span>
              </p>
            </address>
          ))}

          <nav data-ft-reveal aria-label="Footer" className="lg:col-span-2 lg:col-start-8">
            <p className="eyebrow text-gold">Explore</p>
            <ul className="mt-4 space-y-2.5">
              {site.nav.map((l) => (
                <li key={l.href}>
                  <a href={l.href} onClick={(e) => go(e, l.href)} className="text-sm text-cream/80 transition-colors hover:text-gold-light">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div data-ft-reveal className="lg:col-span-2">
            <p className="eyebrow text-gold">Follow</p>
            <ul className="mt-4 space-y-2.5">
              {footer.socials.map((s) => (
                <li key={s.label}>
                  {/* TODO: replace with the client's social profile URLs */}
                  <a href={s.href} className="text-sm text-cream/80 transition-colors hover:text-gold-light">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Allergen + caution */}
        <div data-ft-reveal className="grid gap-4 rounded-[24px] border border-cream/12 p-6 text-[0.82rem] leading-relaxed text-cream/80 sm:p-8 lg:grid-cols-[1fr_2fr] lg:gap-10">
          <p>
            <strong className="font-semibold text-cream">{footer.allergen.split(':')[0]}:</strong>
            {footer.allergen.slice(footer.allergen.indexOf(':') + 1)}
          </p>
          <p>
            <strong className="font-semibold text-cream">{footer.caution.split(':')[0]}:</strong>
            {footer.caution.slice(footer.caution.indexOf(':') + 1)}
          </p>
        </div>
      </div>

      {/* Giant wordmark */}
      <div data-wordmark aria-hidden className="mt-16 select-none overflow-hidden px-3 lg:mt-20">
        <p className="flex justify-center font-display text-[21.5vw] font-normal leading-[0.78] tracking-[-0.045em] text-cocoa">
          {brand.name.split('').map((ch, i) => (
            <span key={i} className="inline-block overflow-hidden pb-[0.06em]">
              <span data-wm-letter className="inline-block">
                {ch}
              </span>
            </span>
          ))}
        </p>
      </div>

      <div className="border-t border-cream/10">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-5 py-6 text-xs text-cream/70 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <p>
            © {YEAR} {company.marketedBy.name} · {brand.name} — {brand.tagline}
          </p>
          <a href="#top" onClick={(e) => go(e, '#top')} className="transition-colors hover:text-gold-light">
            Back to top ↑
          </a>
        </div>
      </div>
    </footer>
  )
}
