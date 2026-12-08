import type { CSSProperties } from 'react'
import { PageMeta } from '../components/layout/PageMeta'
import { SitePage } from '../components/layout/SitePage'
import { d } from '../components/pages/delay'
import { CtaBand, PageIntro, RevealSection } from '../components/pages/PageParts'
import { Icon } from '../components/ui/Icon'
import { Img } from '../components/ui/Img'
import { SectionHeading } from '../components/ui/SectionHeading'
import { VegMark } from '../components/ui/VegMark'
import { pages } from '../content/pages'
import { assets } from '../content/site'

const { about } = pages
const ing = assets.ingredient

const bubbles = [
  { src: ing.moringa, name: 'Moringa', pos: 'left-[2%] top-[14%]', fd: '0s' },
  { src: ing.pea, name: 'Pea protein', pos: 'right-[4%] top-[6%]', fd: '1.2s' },
  { src: ing.monk, name: 'Monk fruit', pos: 'right-[0%] bottom-[18%]', fd: '2.1s' },
  { src: ing.fenugreek, name: 'Fenugreek', pos: 'left-[6%] bottom-[6%]', fd: '3s' },
]

/** Sachet and shake glass on a warm orb, ingredients drifting around them (decorative). */
function HeroVisual() {
  return (
    <div data-reveal="right" style={d(0.2)} aria-hidden="true" className="relative mx-auto aspect-square w-full max-w-[540px]">
      <div className="about-orb absolute inset-[4%] rounded-full" />
      <Img
        src={assets.glassShake}
        alt=""
        width={416}
        height={915}
        className="absolute bottom-[8%] right-[18%] h-[78%] w-auto drop-shadow-[0_24px_30px_rgba(74,36,22,.22)]"
      />
      <Img
        src={assets.sachetFront}
        alt=""
        width={620}
        height={908}
        className="absolute bottom-[10%] left-[16%] h-[66%] w-auto -rotate-[9deg] drop-shadow-[0_24px_30px_rgba(74,36,22,.26)]"
      />
      {bubbles.map((b) => (
        <span
          key={b.name}
          className={`about-bubble absolute ${b.pos} flex size-[17%] items-center justify-center overflow-hidden rounded-full border-4 border-card bg-card shadow-[0_12px_26px_rgba(74,36,22,.16)]`}
          style={{ '--fd': b.fd } as CSSProperties}
        >
          <Img src={b.src} alt="" width={120} height={120} loading="lazy" className="size-full object-cover" />
        </span>
      ))}
    </div>
  )
}

const { story, note } = about

/** Short lines ("But something felt missing.") are set as italic display beats. */
const isBeat = (p: string) => p.length <= 50

function Monogram({ dark = false, size = 'size-14 text-[20px]' }: { dark?: boolean; size?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-center justify-center rounded-full font-display font-extrabold italic ${size} ${dark ? 'bg-gold-light text-cocoa-deep' : 'bg-brown text-gold-light'}`}
    >
      {story.founder.initials}
    </span>
  )
}

/** The founder's story: sticky heading + byline on the left, the chapters on the right. */
function Story() {
  return (
    <RevealSection id={story.id} aria-labelledby="h-story" className="bg-cream py-20 md:py-28">
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-12 px-[6%] lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading
            id="h-story"
            eyebrow={story.eyebrow}
            lines={story.titleLines}
            accent={story.titleAccent}
            sizeClass="text-[clamp(36px,3.3vw,52px)] leading-[1.08]"
          />
          <div data-reveal="up" style={d(0.3)} className="mt-9 inline-flex items-center gap-4 rounded-full border border-gold/30 bg-card py-2.5 pl-2.5 pr-7">
            <Monogram />
            <span>
              <span className="block text-[16px] font-bold text-ink">{story.founder.name}</span>
              <span className="block text-[13px] font-semibold text-muted">{story.founder.role}</span>
            </span>
          </div>
        </div>

        <div className="max-w-[700px]">
          <p data-reveal="up" style={d(0.15)} className="m-0 text-[19px] font-semibold leading-[1.65] text-ink md:text-xl">
            {story.lead}
          </p>
          <blockquote
            data-reveal="up"
            style={d(0.25)}
            className="mx-0 my-9 border-l-4 border-gold pl-6 font-display text-[clamp(26px,2.7vw,38px)] font-bold italic leading-[1.22] text-choc-accent md:pl-8"
          >
            <p className="m-0">{story.question}</p>
          </blockquote>
          {story.chapters.map((c, i) => (
            <div key={c.title ?? 'opening'} data-reveal="up" style={d(0.3 + i * 0.05)} className={c.title ? 'mt-14' : ''}>
              {c.title && (
                <h3 className="m-0 flex items-center gap-3 font-display text-[clamp(26px,2.4vw,32px)] font-extrabold leading-tight text-ink">
                  <span aria-hidden="true" className="h-0.5 w-8 flex-none rounded-full bg-gold" />
                  {c.title}
                </h3>
              )}
              {c.paragraphs.map((p) => (
                <p
                  key={p}
                  className={
                    isBeat(p)
                      ? 'mb-0 mt-6 font-display text-[23px] font-bold italic leading-snug text-choc-accent'
                      : 'mb-0 mt-5 text-[17px] font-medium leading-[1.75] text-body'
                  }
                >
                  {p}
                </p>
              ))}
            </div>
          ))}
        </div>
      </div>
    </RevealSection>
  )
}

/** "A note from Sakshi Singla": the founder's own words on the dark band, signed. */
function FounderNote() {
  const [first, ...rest] = note.paragraphs
  return (
    <RevealSection aria-labelledby="h-note" className="numbers-band on-dark py-20 md:py-28">
      <figure className="relative m-0 mx-auto max-w-[940px] px-[6%]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 left-[3%] select-none font-display text-[180px] font-extrabold leading-none text-gold-light/15 md:-top-14 md:text-[240px]"
        >
          “
        </span>
        <h2 id="h-note" data-reveal="up" className="eyebrow relative m-0 text-gold-light">
          {note.eyebrow}
        </h2>
        <blockquote className="relative mx-0 mb-0 mt-7">
          <p data-reveal="up" style={d(0.1)} className="m-0 font-display text-[clamp(25px,2.6vw,36px)] font-bold leading-[1.3] text-[#FFF3DA]">
            {first}
          </p>
          <div data-reveal="up" style={d(0.2)}>
            {rest.map((p) => (
              <p
                key={p}
                className={
                  isBeat(p)
                    ? 'mb-0 mt-7 font-display text-[26px] font-bold italic text-[#E3B07A]'
                    : 'mb-0 mt-5 text-[17px] font-medium leading-[1.75] text-on-dark md:text-lg'
                }
              >
                {p}
              </p>
            ))}
          </div>
        </blockquote>
        <figcaption data-reveal="up" style={d(0.3)} className="mt-10 flex items-center gap-4 border-t border-gold-light/20 pt-8">
          <Monogram dark />
          <span>
            <span className="block font-display text-[22px] font-extrabold italic text-[#FFF3DA]">{story.founder.name}</span>
            <span className="block text-[13px] font-bold uppercase tracking-[.16em] text-gold-light">{story.founder.role}</span>
          </span>
        </figcaption>
      </figure>
    </RevealSection>
  )
}

/** /about — the founder's story and note, what goes in the sachet, who makes it. */
export default function AboutPage() {
  return (
    <SitePage>
      <PageMeta {...about.meta} path="/about" />
      <PageIntro crumb="About" {...about.hero} primary={about.hero.primaryCta} secondary={about.hero.secondaryCta} aside={<HeroVisual />} />
      <Story />
      <FounderNote />

      {/* From vision to sachet */}
      <RevealSection aria-labelledby="h-beliefs" className="bg-sand py-20 md:py-28">
        <div className="mx-auto max-w-[1440px] px-[6%]">
          <SectionHeading id="h-beliefs" eyebrow={about.beliefs.eyebrow} lines={about.beliefs.titleLines} accent={about.beliefs.titleAccent} />
          <ul className="m-0 mt-14 grid list-none grid-cols-1 gap-[22px] p-0 md:grid-cols-3">
            {about.beliefs.items.map((b, i) => (
              <li key={b.title} data-reveal="up" style={d(0.15 + i * 0.1)}>
                <div className="card h-full rounded-[26px] border border-gold/28 bg-card px-[26px] pb-8 pt-[30px]">
                  <span data-pop style={d(0.35 + i * 0.1)} className="flex size-[60px] items-center justify-center rounded-full bg-on-dark">
                    <Icon name={b.icon} size={28} />
                  </span>
                  <h3 className="mt-[22px] text-[21px] font-bold text-ink">{b.title}</h3>
                  <p className="mt-2 text-[15px] font-medium leading-[1.6] text-body">{b.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </RevealSection>

      {/* The recipe: in / out */}
      <RevealSection aria-labelledby="h-recipe" className="bg-cream py-20 md:py-28">
        <div className="mx-auto max-w-[1440px] px-[6%]">
          <SectionHeading id="h-recipe" eyebrow={about.recipe.eyebrow} lines={about.recipe.titleLines} accent={about.recipe.titleAccent} />
          <div className="mt-14 grid grid-cols-1 gap-[22px] lg:grid-cols-[1.6fr_1fr]">
            <div data-reveal="up" style={d(0.15)} className="rounded-[26px] border border-gold/28 bg-card p-7 md:p-9">
              <h3 className="m-0 text-xs font-extrabold tracking-[.2em] text-gold-text">{about.recipe.inTitle.toUpperCase()}</h3>
              <ul className="m-0 mt-5 grid list-none grid-cols-1 gap-x-8 gap-y-3.5 p-0 sm:grid-cols-2">
                {about.recipe.in.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-[15.5px] font-semibold text-ink">
                    <span aria-hidden="true" className="mt-[3px] flex size-5 flex-none items-center justify-center rounded-full bg-veg/12 text-veg">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12l5 5L20 7" />
                      </svg>
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div data-reveal="up" style={d(0.25)} className="on-dark flex flex-col rounded-[26px] bg-brown p-7 text-on-dark md:p-9">
              <h3 className="m-0 text-xs font-extrabold tracking-[.2em] text-gold-light">{about.recipe.outTitle.toUpperCase()}</h3>
              <ul className="m-0 mt-5 flex list-none flex-col gap-3 p-0">
                {about.recipe.out.map((item) => (
                  <li key={item} className="flex items-center gap-3 font-display text-[26px] font-bold text-[#FFF3DA]">
                    <span aria-hidden="true" className="flex size-7 flex-none items-center justify-center rounded-full border border-gold-light/50 text-gold-light">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </span>
                    <span>
                      <span className="sr-only">No </span>
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-auto flex items-center gap-2 pt-8 text-sm font-semibold text-on-dark-muted">
                <span className="rounded-[3px] bg-card p-0.5">
                  <VegMark />
                </span>
                {about.recipe.outNote}
              </p>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* Numbers */}
      <RevealSection aria-label="VedikCare in numbers" className="numbers-band on-dark py-16 md:py-20">
        <ul className="mx-auto my-0 grid max-w-[1440px] list-none grid-cols-2 gap-x-6 gap-y-10 px-[6%] lg:grid-cols-4">
          {about.numbers.map((n, i) => (
            <li key={n.small} data-reveal="up" style={d(0.1 + i * 0.1)} className="border-l border-gold-light/30 pl-5">
              <div className="font-display text-[clamp(44px,5vw,72px)] font-extrabold leading-none text-[#FFF3DA]">{n.big}</div>
              <div className="mt-2 text-[13px] font-bold uppercase tracking-[.14em] text-gold-light">{n.small}</div>
            </li>
          ))}
        </ul>
      </RevealSection>

      {/* Who makes it */}
      <RevealSection aria-labelledby="h-makers" className="bg-cream py-20 md:py-28">
        <div className="mx-auto max-w-[1440px] px-[6%]">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading id="h-makers" eyebrow={about.makers.eyebrow} lines={about.makers.titleLines} accent={about.makers.titleAccent} />
            <p data-reveal="up" style={d(0.2)} className="m-0 max-w-[420px] text-base font-medium leading-[1.6] text-body md:text-[17px]">
              {about.makers.intro}
            </p>
          </div>
          <div className="mt-14 grid grid-cols-1 gap-[22px] md:grid-cols-2">
            {about.makers.companies.map((c, i) => (
              <div key={c.title} data-reveal="up" style={d(0.15 + i * 0.1)} className="rounded-[26px] border border-gold/28 bg-card p-7 md:p-9">
                <p className="m-0 text-xs font-extrabold tracking-[.2em] text-gold-text">{c.title.toUpperCase()}</p>
                <h3 className="mt-3 font-display text-[26px] font-extrabold leading-tight text-ink">{c.name}</h3>
                <p className="mt-3 text-[15px] font-medium leading-[1.6] text-body">{c.address}</p>
                <p className="mt-4 inline-flex rounded-full bg-on-dark px-3.5 py-1.5 text-[12.5px] font-bold text-cocoa-deep">FSSAI Lic. No. {c.fssai}</p>
              </div>
            ))}
          </div>
          <ul data-reveal="up" style={d(0.35)} className="m-0 mt-8 flex list-none flex-wrap gap-2.5 p-0">
            {about.makers.badges.map((b) => (
              <li key={b} className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-card px-4 py-2 text-[13px] font-bold text-ink">
                {b === '100% vegetarian' && <VegMark />}
                {b}
              </li>
            ))}
          </ul>
        </div>
      </RevealSection>

      <CtaBand {...about.cta} />
    </SitePage>
  )
}
