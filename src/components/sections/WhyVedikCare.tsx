import { Fragment, useRef, type CSSProperties } from 'react'
import { useSectionReveal, useTilt } from '../../animations'
import { site } from '../../content/site'
import { Icon } from '../ui/Icon'
import { SectionHeading } from '../ui/SectionHeading'

const { why } = site
const d = (s: number) => ({ '--d': `${s.toFixed(2)}s` }) as CSSProperties

/**
 * Why VedikCare: 4 benefit cards (rise in, icons pop, lean toward the cursor) + the brown
 * "Who can use it" strip (items arrive one by one).
 */
export function WhyVedikCare() {
  const root = useRef<HTMLElement>(null)
  useSectionReveal(root)
  useTilt(root)

  return (
    <section ref={root} id={why.id} aria-labelledby="h-ben" className="relative bg-cream py-20 md:py-[120px]">
      <div className="mx-auto max-w-[1440px] px-[6%]">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading id="h-ben" eyebrow={why.eyebrow} lines={why.titleLines} accent={why.titleAccent} />
          <p data-reveal="up" style={d(0.2)} className="m-0 max-w-[420px] text-base font-medium leading-[1.6] text-body md:text-[17px]">
            {why.intro}
          </p>
        </div>

        <ul className="m-0 mt-14 grid list-none grid-cols-1 gap-[22px] p-0 md:grid-cols-2 xl:grid-cols-4">
          {why.benefits.map((b, i) => (
            <li key={b.title} data-reveal="up" style={d(0.15 + i * 0.1)}>
              <div data-tilt className="card h-full rounded-[26px] border border-gold/28 bg-card px-[26px] pb-8 pt-[30px]">
                <span data-pop style={d(0.35 + i * 0.1)} className="flex size-[60px] items-center justify-center rounded-full bg-on-dark">
                  <Icon name={b.icon} size={28} />
                </span>
                <h3 className="mt-[22px] text-[21px] font-bold text-ink">{b.title}</h3>
                <p className="mt-2 text-[15px] font-medium leading-[1.6] text-body">{b.text}</p>
              </div>
            </li>
          ))}
        </ul>

        <p data-reveal="up" style={d(0.45)} className="m-0 mt-6">
          <span className="inline-flex items-start gap-1.5 rounded-full border border-gold/45 bg-card px-4 py-2 text-[13px] font-semibold leading-[1.45] text-body max-sm:rounded-2xl">
            <span aria-hidden="true" className="mt-[3px] text-[17px] font-extrabold leading-none tracking-[-.04em] text-gold-text">
              **
            </span>
            {why.bloodSugarNote}
          </span>
        </p>

        <div
          data-reveal="up"
          style={d(0.5)}
          className="mt-7 flex flex-wrap items-center gap-x-[34px] gap-y-[18px] rounded-[26px] bg-brown px-[30px] py-[26px] text-on-dark"
        >
          <h3 className="m-0 text-[13px] font-extrabold tracking-[.22em] text-gold-light">{why.whoTitle}</h3>
          <ul className="m-0 flex list-none flex-wrap items-center gap-x-[34px] gap-y-3 p-0 max-sm:flex-col max-sm:items-start">
            {why.who.map((w, i) => (
              <Fragment key={w}>
                {i > 0 && (
                  <li aria-hidden="true" data-pop style={d(0.6 + i * 0.1)} className="text-gold max-sm:hidden">
                    •
                  </li>
                )}
                <li data-reveal="left" style={d(0.6 + i * 0.1)} className="text-[15px] font-semibold">
                  {w}
                </li>
              </Fragment>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
