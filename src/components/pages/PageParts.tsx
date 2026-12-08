import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useSectionReveal } from '../../animations'
import { ButtonLink } from '../ui/Button'
import { SectionHeading } from '../ui/SectionHeading'
import { d } from './delay'


type Cta = { label: string; href: string }

/** A <section> that gets `.is-in` when scrolled into view, so its data-reveal children animate. */
export function RevealSection({
  children,
  className = '',
  ...rest
}: { children: ReactNode; className?: string; id?: string; 'aria-labelledby'?: string; 'aria-label'?: string }) {
  const root = useRef<HTMLElement>(null)
  useSectionReveal(root)
  return (
    <section ref={root} className={`relative ${className}`} {...rest}>
      {children}
    </section>
  )
}

/** "Home / Page" trail above a page's h1. */
export function Crumbs({ current }: { current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="crumbs text-[13px] font-semibold text-muted">
      <ol className="m-0 flex list-none items-center gap-2 p-0">
        <li>
          <Link to="/">Home</Link>
        </li>
        <li aria-hidden="true" className="text-gold">
          /
        </li>
        <li aria-current="page" className="text-ink">
          {current}
        </li>
      </ol>
    </nav>
  )
}

/**
 * Page opening: breadcrumb, eyebrow + h1 (masked line-rise, swoosh), intro, buttons, and an
 * optional visual on the right (stacks below on small screens).
 */
export function PageIntro({
  crumb,
  eyebrow,
  titleLines,
  titleAccent,
  intro,
  primary,
  secondary,
  aside,
}: {
  crumb: string
  eyebrow: string
  titleLines: string[]
  titleAccent: string
  intro: string
  primary?: Cta
  secondary?: Cta
  aside?: ReactNode
}) {
  return (
    <RevealSection aria-labelledby="page-title" className="page-intro overflow-hidden">
      <div
        className={`mx-auto flex max-w-[1440px] flex-col gap-10 px-[6%] pb-16 pt-8 md:pb-24 md:pt-12 ${aside ? 'lg:flex-row lg:items-center lg:gap-14' : ''}`}
      >
        <div className={aside ? 'lg:flex-[1_1_54%]' : 'max-w-[820px]'}>
          <div data-reveal="up" className="mb-8 md:mb-12">
            <Crumbs current={crumb} />
          </div>
          <SectionHeading
            as="h1"
            id="page-title"
            eyebrow={eyebrow}
            lines={titleLines}
            accent={titleAccent}
            sizeClass="text-[clamp(42px,5.4vw,80px)] leading-[1.02]"
          />
          <p data-reveal="up" style={d(0.25)} className="mt-6 max-w-[580px] text-[17px] font-medium leading-[1.65] text-body md:text-lg">
            {intro}
          </p>
          {(primary || secondary) && (
            <div data-reveal="up" style={d(0.35)} className="mt-8 flex flex-wrap gap-3.5">
              {primary && <ButtonLink href={primary.href}>{primary.label}</ButtonLink>}
              {secondary && (
                <ButtonLink href={secondary.href} variant="secondary">
                  {secondary.label}
                </ButtonLink>
              )}
            </div>
          )}
        </div>
        {aside && <div className="lg:flex-[1_1_46%]">{aside}</div>}
      </div>
    </RevealSection>
  )
}

/** Brown closing band with a heading and two buttons. */
export function CtaBand({ title, text, primary, secondary }: { title: string; text: string; primary: Cta; secondary: Cta }) {
  return (
    <RevealSection aria-labelledby="cta-title" className="bg-cream px-[6%] pb-20 md:pb-28">
      <div
        data-reveal="up"
        className="on-dark relative mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-7 overflow-hidden rounded-[32px] bg-brown px-8 py-11 md:flex-row md:items-center md:px-14 md:py-14"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-[340px] rounded-full"
          style={{ background: 'radial-gradient(closest-side, rgba(233,196,106,.28), rgba(233,196,106,0))' }}
        />
        <div className="relative">
          <h2 id="cta-title" className="m-0 font-display text-[clamp(30px,3.4vw,48px)] font-extrabold leading-[1.08] text-[#FFF3DA]">
            {title}
          </h2>
          <p className="mt-3 text-base font-medium text-on-dark-muted md:text-[17px]">{text}</p>
        </div>
        <div className="relative flex flex-wrap gap-3">
          <ButtonLink href={primary.href} className="!bg-on-dark !text-cocoa-dark hover:!bg-[#FFF3DA]">
            {primary.label}
          </ButtonLink>
          <ButtonLink href={secondary.href} variant="secondary" className="!border-on-dark/60 !text-on-dark hover:!bg-on-dark hover:!text-cocoa-dark">
            {secondary.label}
          </ButtonLink>
        </div>
      </div>
    </RevealSection>
  )
}
