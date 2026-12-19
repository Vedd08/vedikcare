import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useSectionReveal } from '../../animations'
import { assets, site } from '../../content/site'
import { Img } from '../ui/Img'
import { SiteLink } from '../ui/SiteLink'
import { Swoosh } from '../ui/Swoosh'
import { META_PIXEL_ID } from '../../lib/features'
import { useAdCookies } from '../../lib/metaPixel'
import { emailAltHref, emailHref, whatsappHref } from '../../lib/contact'
import './footer.css'

const { footer, company, contact, policies } = site
/** Only icons that lead somewhere: WhatsApp uses the contact number, the others appear once their link is in site.ts. */
const socials = site.socials.map((s) => (s.id === 'whatsapp' && whatsappHref ? { ...s, href: whatsappHref } : s)).filter((s) => s.href !== '#')
const d = (s: number) => ({ ['--d' as string]: `${s}s` })

/** Serrated sachet edge as an SVG path (n teeth across a 1440×18 box). */
function teethPath(n: number) {
  const w = 1440 / n
  let p = 'M0 18'
  for (let i = 0; i < n; i++) p += ` L${(i * w + w / 2).toFixed(1)} 2 L${((i + 1) * w).toFixed(1)} 18`
  return `${p} Z`
}
const TEETH_DESKTOP = teethPath(90)
const TEETH_MOBILE = teethPath(40)

/** Email, or an Indian mobile: 10 digits starting 6–9, optional +91 / 91 (spaces and dashes ignored). */
function isValidContact(value: string) {
  const v = value.trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return true
  return /^(?:\+?91)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''))
}


const icons: Record<(typeof socials)[number]['id'], string> = {
  instagram: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17.5 6.5h.01',
  facebook: 'M15 3h-2a4 4 0 0 0-4 4v3H7v4h2v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2z',
  whatsapp: 'M4 20l1.5-4A8 8 0 1 1 8 18.5zM9 9c0 3 3 6 6 6l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z',
  youtube: 'M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM10 9l5 3-5 3z',
}

const linkCls = 'seal-link inline-block py-1.5 text-[15px] font-medium leading-none text-[#F3D9A6] no-underline'
const colTitle = 'mb-2.5 text-xs font-extrabold tracking-[.2em] text-gold-light'

/** Route-aware link (see SiteLink); renders plain text when there's no destination yet. */
function FooterLink({ href, children, className = linkCls }: { href?: string; children: ReactNode; className?: string }) {
  if (!href) return <span className={className}>{children}</span>
  return (
    <SiteLink href={href} className={className}>
      {children}
    </SiteLink>
  )
}

/** Footer — "Sachet Seal": serrated edge + crimp, tear line, CTA + tear-off ticket, link columns, trust, legal. */
export function Footer() {
  const root = useRef<HTMLElement>(null)
  const askAdCookies = useAdCookies((s) => s.ask)
  useSectionReveal(root)

  return (
    <footer ref={root} id="site-footer" className="seal on-dark relative bg-cream pt-[30px] text-on-dark">
      {/* Sachet top: serrated edge + crimp band */}
      <svg aria-hidden="true" width="100%" height="18" viewBox="0 0 1440 18" preserveAspectRatio="none" className="hidden sm:block">
        <path d={TEETH_DESKTOP} fill="#5A2C16" />
      </svg>
      <svg aria-hidden="true" width="100%" height="18" viewBox="0 0 1440 18" preserveAspectRatio="none" className="block sm:hidden">
        <path d={TEETH_MOBILE} fill="#5A2C16" />
      </svg>
      <div aria-hidden="true" className="seal-crimp" />

      <div className="seal-body relative">
        {/* Tear line */}
        <div aria-hidden="true" className="relative mx-auto h-10 max-w-[1440px] overflow-hidden">
          <div className="seal-perf-outer">
            <div className="seal-perf-inner">
              <svg width="100%" height="40" className="absolute left-0 top-0">
                <line x1="0" y1="20" x2="100%" y2="20" stroke="rgba(243,217,166,.55)" strokeWidth="1.5" strokeDasharray="6 7" />
              </svg>
            </div>
          </div>
          <div className="seal-scis-track">
            <span className="absolute left-0 top-2 flex items-center gap-1.5 bg-brown sm:-translate-x-1/2 px-2 text-[11px] font-bold tracking-[.2em] text-gold-light">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E9C46A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12" />
              </svg>
              {footer.tearHere}
            </span>
          </div>
        </div>

        <div className="mx-auto max-w-[1440px] px-[6%] pt-[30px]">
          {/* CTA + ticket */}
          <div className="flex flex-col gap-11 lg:flex-row lg:items-center">
            <div data-reveal="up" className="lg:flex-[1_1_460px]">
              <p className="eyebrow mb-3 text-gold-light">{footer.eyebrow}</p>
              <h2 className="m-0 font-display text-[clamp(40px,4.6vw,72px)] font-extrabold leading-[1.02] text-[#FFF3DA]">
                {footer.title}
                <br />
                <em className="font-bold text-[#E3B07A]">{footer.titleAccent}</em>
              </h2>
              <Swoosh className="mt-2" />
              <FooterLink
                href={footer.cta.href}
                className="mt-[22px] inline-block rounded-full bg-on-dark px-7 py-4 text-base font-extrabold text-cocoa-dark no-underline transition-colors hover:bg-[#FFF3DA]"
              >
                {footer.cta.label}
              </FooterLink>
            </div>

            <div data-reveal="up" style={d(0.15)} className="w-full max-w-[640px] lg:flex-[1_1_520px]">
              <div className="seal-ticket-lift">
                <Ticket />
              </div>
            </div>
          </div>

          {/* Columns */}
          <div
            data-reveal="up"
            style={d(0.25)}
            className="mt-16 grid grid-cols-1 gap-9 border-t border-[rgba(243,217,166,.18)] pt-10 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5"
          >
            <div className="sm:col-span-2 lg:col-span-4 xl:col-span-1">
              <div className="flex items-center gap-2.5">
                <Img src={assets.logoMark} alt="" width={326} height={220} loading="lazy" className="h-[46px] w-auto" />
                <Img src={assets.wordmarkCream} alt={site.brand.name} width={559} height={110} loading="lazy" className="h-[25px] w-auto" />
              </div>
              <p className="mt-3.5 text-sm font-medium leading-[1.6] text-[#E3CDAA]">{footer.tagline}</p>
              <ul className="m-0 mt-4 flex list-none gap-2.5 p-0">
                {socials.map((s) => (
                  <li key={s.id}>
                    <a
                      href={s.href}
                      aria-label={s.label}
                      className="seal-soc inline-flex size-11 items-center justify-center rounded-full bg-[rgba(255,243,218,.08)]"
                      {...(s.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    >
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F3D9A6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d={icons[s.id]} />
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {[footer.columns.shop, footer.columns.learn].map((col) => (
              <nav key={col.title} aria-label={col.title.charAt(0) + col.title.slice(1).toLowerCase()} className="flex flex-col items-start">
                <span className={colTitle}>{col.title}</span>
                {col.links.map((l) => (
                  <FooterLink key={l.label} href={l.href}>
                    {l.label}
                  </FooterLink>
                ))}
              </nav>
            ))}

            <nav aria-label="Help" className="flex flex-col items-start">
              <span className={colTitle}>{footer.columns.help.title}</span>
              <FooterLink href="/track">{footer.columns.help.track}</FooterLink>
              {footer.columns.help.links.map((l) => (
                <FooterLink key={l.label} href={policies[l.key]}>
                  {l.label}
                </FooterLink>
              ))}
            </nav>

            <div className="flex flex-col items-start">
              <span className={colTitle}>{footer.columns.contactTitle}</span>
              <FooterLink href={emailHref}>{contact.email}</FooterLink>
              <FooterLink href={emailAltHref}>{contact.emailAlt}</FooterLink>
              <FooterLink href={whatsappHref}>{contact.phone}</FooterLink>
              <span className="py-1.5 text-[15px] font-medium text-[#E3CDAA]">{contact.city}</span>
            </div>
          </div>

          {/* Trust pills */}
          <ul data-reveal="up" style={d(0.35)} className="m-0 mt-9 flex list-none flex-wrap gap-2.5 p-0">
            {footer.trust.map((t, i) => (
              <li
                key={t}
                className="inline-flex items-center gap-2 rounded-full border border-[rgba(243,217,166,.35)] px-4 py-[9px] text-[12.5px] font-bold text-on-dark"
              >
                {i === 0 && (
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#E9C46A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" />
                  </svg>
                )}
                {i === 2 && (
                  <span aria-hidden="true" className="inline-flex size-3 items-center justify-center border-[1.5px] border-[#7FBF6A]">
                    <span className="size-1.5 rounded-full bg-[#7FBF6A]" />
                  </span>
                )}
                {t}
              </li>
            ))}
          </ul>

          {/* Legal */}
          <div
            data-reveal="up"
            style={d(0.42)}
            className="mt-[34px] grid grid-cols-1 gap-x-10 gap-y-[18px] border-t border-[rgba(243,217,166,.18)] py-[22px] text-[12.5px] font-medium leading-[1.65] text-[#D9C09A] sm:grid-cols-2"
          >
            <p className="m-0">
              {[company.marketedBy, company.manufacturedBy].map((c, i) => (
                <span key={c.title}>
                  {i > 0 && <br />}
                  <strong className="text-on-dark">{c.title}</strong> {c.name}, {c.address} · FSSAI Lic. No. {c.fssai}
                </span>
              ))}
            </p>
            <p className="m-0">
              <strong className="text-on-dark">Allergen information:</strong> {footer.allergen}{' '}
              <strong className="text-on-dark">Caution:</strong> {footer.caution}
            </p>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="bg-cocoa-dark">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-[6%] py-[18px] text-[12.5px] font-medium text-[#B89C76]">
            <span>{footer.copyright}</span>
            {META_PIXEL_ID && (
              <button type="button" onClick={askAdCookies} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-bold text-gold-light hover:text-[#FFF3DA]">
                Ad cookies
              </button>
            )}
            <FooterLink href="#top" className="text-[13px] font-bold text-gold-light no-underline hover:text-[#FFF3DA]">
              {footer.backToTop}
            </FooterLink>
          </div>
        </div>
      </div>
    </footer>
  )
}

/** Tear-off ticket with the sign-up form (UI only for now). */
function Ticket() {
  const t = footer.ticket
  const inputId = useId()
  const errorId = useId()
  const [joined, setJoined] = useState(false)
  const [error, setError] = useState(false)

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const value = String(new FormData(e.currentTarget).get('contact') ?? '')
    if (!isValidContact(value)) {
      setError(true)
      return
    }
    // TODO: connect to the list provider in the next phase
    setError(false)
    setJoined(true)
  }

  return (
    <div className="seal-ticket relative flex flex-col rounded-[22px] bg-[#FBF5EC] text-ink sm:flex-row">
      <div className="border-b-2 border-dashed border-[rgba(122,88,18,.35)] p-[26px] sm:flex-[0_0_72%] sm:border-b-0 sm:border-r-2 sm:pl-[30px]">
        <p className="m-0 text-[11px] font-extrabold tracking-[.2em] text-gold-text">{t.eyebrow}</p>
        <h3 className="mt-2 font-display text-[26px] font-extrabold leading-[1.15]">{t.title}</h3>
        {joined ? (
          <p role="status" className="mt-[18px] text-[15px] font-bold text-veg">
            {t.success}
          </p>
        ) : (
          <form onSubmit={onSubmit} noValidate className="mt-4">
            <label htmlFor={inputId} className="sr-only">
              {t.inputLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id={inputId}
                name="contact"
                type="text"
                inputMode="email"
                autoComplete="email"
                required
                placeholder={t.inputLabel}
                aria-invalid={error || undefined}
                aria-describedby={error ? errorId : undefined}
                onChange={() => error && setError(false)}
                className="seal-input h-12 min-w-0 flex-[1_1_200px] rounded-full border-[1.5px] border-brown/25 bg-card px-[18px] text-[15px] font-medium text-ink aria-invalid:border-[#A3392B]"
              />
              <button
                type="submit"
                className="h-12 cursor-pointer rounded-full border-0 bg-brown px-[22px] text-sm font-extrabold text-[#FFF3DA] transition-colors hover:bg-cocoa-deep"
              >
                {t.submit}
              </button>
            </div>
            {error && (
              <p id={errorId} role="alert" className="mt-2 text-[13px] font-semibold text-[#A3392B]">
                {t.error}
              </p>
            )}
          </form>
        )}
      </div>
      <div className="flex h-28 flex-row items-center justify-center gap-4 px-2.5 text-center sm:h-auto sm:flex-1 sm:flex-col sm:gap-0 sm:py-[18px]">
        <Img src={assets.logoMark} alt="" width={326} height={220} loading="lazy" className="h-auto w-12 sm:w-16" />
        <div>
          <div className="mt-0 text-[30px] font-extrabold leading-tight text-ink sm:mt-1.5">{t.stubBig}</div>
          <div className="text-[10px] font-bold tracking-[.16em] text-gold-text">{t.stubSmall}</div>
        </div>
      </div>
    </div>
  )
}
