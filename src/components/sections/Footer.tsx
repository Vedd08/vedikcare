import { useRef, type CSSProperties, type MouseEvent } from 'react'
import { scrollToHash, useSectionReveal } from '../../animations'
import { site } from '../../content/site'
import { Logo } from '../ui/Logo'

const { footer, company } = site
const d = (s: number) => ({ '--d': `${s.toFixed(2)}s` }) as CSSProperties

/** Cocoa footer: brand, explore links, marketed / manufactured by (FSSAI), allergen + caution, rising wordmark. */
export function Footer() {
  const root = useRef<HTMLElement>(null)
  useSectionReveal(root)

  const go = (e: MouseEvent, href: string) => {
    e.preventDefault()
    scrollToHash(href)
  }

  return (
    <footer ref={root} id="site-footer" className="on-dark relative overflow-hidden bg-cocoa-deep pb-9 text-[#E9D3B0]">
      <svg aria-hidden="true" width="100%" height="28" viewBox="0 0 1440 28" preserveAspectRatio="none" className="block bg-cream">
        <path d="M0 28 Q 720 -6 1440 28 Z" fill="#2B140B" />
        <path d="M0 26 Q 720 -8 1440 26" fill="none" stroke="#C9962B" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className="mx-auto max-w-[1440px] px-[6%] pt-[60px]">
        <div className="flex flex-wrap justify-between gap-12">
          <div data-reveal="up" className="max-w-[360px] flex-[1_1_280px]">
            <Logo tone="light" markClass="h-12" wordClass="h-[26px]" />
            <p className="mt-[18px] text-sm font-medium leading-[1.6] text-on-dark-muted">{footer.about}</p>
          </div>

          <nav aria-label="Footer" data-reveal="up" style={d(0.1)} className="flex-[0_1_180px]">
            <h2 className="m-0 mb-3 text-xs font-extrabold tracking-[.2em] text-gold-light">{footer.exploreTitle}</h2>
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {footer.explore.map((l) => (
                <li key={l.href}>
                  <a href={l.href} onClick={(e) => go(e, l.href)} className="text-sm font-medium text-[#E9D3B0] no-underline hover:text-[#FFF3DA]">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {[company.marketedBy, company.manufacturedBy].map((c, i) => (
            <address
              key={c.title}
              data-reveal="up"
              style={d(0.2 + i * 0.1)}
              className="max-w-[320px] flex-[1_1_260px] text-[13px] font-medium not-italic leading-[1.65] text-on-dark-muted"
            >
              <h2 className="m-0 mb-3 text-xs font-extrabold tracking-[.2em] text-gold-light">{c.title}</h2>
              {c.name}
              <br />
              {c.address}
              <br />
              FSSAI Lic. No. {c.fssai}
            </address>
          ))}
        </div>

        <p
          data-reveal="up"
          style={d(0.35)}
          className="m-0 mt-11 max-w-[980px] border-t border-gold-light/20 pt-[22px] text-[12.5px] font-medium leading-[1.65] text-[#C9AE86]"
        >
          <strong className="text-[#E9D3B0]">Allergen information:</strong> {footer.allergen}{' '}
          <strong className="text-[#E9D3B0]">Caution:</strong> {footer.caution}
        </p>

        {/* Giant wordmark rises in (decorative; rendered from data-num so it is not read as text) */}
        <div aria-hidden="true" className="mt-10 overflow-hidden">
          <div
            data-num={site.brand.name}
            className="footer-word whitespace-nowrap font-display text-[clamp(72px,15vw,230px)] font-extrabold leading-[.85] tracking-[-.02em] text-[#3E1F10]"
          />
        </div>

        <div className="mt-[18px] flex flex-wrap justify-between gap-3 text-xs font-medium text-[#A88E6A]">
          <span>{footer.copyright}</span>
          {/* TODO (checkout phase): real Privacy / Terms / Shipping & Returns pages */}
          <span>{footer.legal}</span>
        </div>
      </div>
    </footer>
  )
}
