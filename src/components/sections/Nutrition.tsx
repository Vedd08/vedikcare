import { useRef, type CSSProperties } from 'react'
import { countUp, useSectionReveal } from '../../animations'
import { site } from '../../content/site'
import { SectionHeading } from '../ui/SectionHeading'

const { nutrition } = site
const d = (s: number) => ({ '--d': `${s.toFixed(2)}s` }) as CSSProperties

/**
 * Nutrition: dark cocoa section, 4 stats (24 and 138 count up on enter) and the
 * pack nutrition table (rows cascade 50ms apart; the table scrolls inside its
 * box on narrow screens).
 */
export function Nutrition() {
  const root = useRef<HTMLElement>(null)
  useSectionReveal(root, (reduce) => {
    root.current
      ?.querySelectorAll<HTMLElement>('[data-count]')
      .forEach((el) => countUp(el, Number(el.dataset.count), { delay: 0.3, duration: 1.3, reduce }))
  })

  return (
    <section
      ref={root}
      id={nutrition.id}
      aria-labelledby="h-nut"
      className="on-dark relative py-20 text-on-dark md:py-[120px]"
      style={{ background: 'radial-gradient(ellipse 70% 80% at 30% 30%, #5A2C16 0%, #3A1B0E 55%, #2B140B 100%)' }}
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-12 px-[6%] xl:flex-row xl:items-center xl:gap-[60px]">
        <div className="xl:flex-[1_1_420px]">
          <SectionHeading id="h-nut" eyebrow={nutrition.eyebrow} lines={nutrition.titleLines} accent={nutrition.titleAccent} tone="dark" />
          <dl className="m-0 mt-11 grid max-w-[520px] grid-cols-2 gap-x-[30px] gap-y-[34px]">
            {nutrition.stats.map((s, i) => (
              <div key={s.label} data-reveal="up" style={d(0.15 + i * 0.1)} className="flex flex-col-reverse">
                <dt className="mt-2 text-sm font-semibold text-on-dark-muted">{s.label}</dt>
                <dd className="m-0 whitespace-nowrap text-[32px] font-extrabold leading-none text-gold-light sm:text-[40px] md:text-[54px]">
                  {s.countTo !== undefined ? (
                    <>
                      <span data-count={s.countTo}>{s.countTo}</span>
                      {s.suffix}
                    </>
                  ) : (
                    s.text
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div data-reveal="up" style={d(0.2)} className="min-w-0 xl:flex-[1_1_520px]">
          <div className="overflow-hidden rounded-[26px] bg-[#FBF5EC] text-ink shadow-[0_30px_60px_rgba(0,0,0,.35)]">
            <div className="flex flex-wrap items-baseline justify-between gap-2 bg-brown px-[26px] py-[18px] text-[#FFF3DA]">
              <h3 className="m-0 text-base font-extrabold tracking-[.06em] md:text-lg">{nutrition.tableTitle}</h3>
              <span className="text-xs font-semibold text-gold-light">{nutrition.tableServing}</span>
            </div>
            <div
              className="overflow-x-auto focus-visible:outline-offset-[-3px]"
              tabIndex={0}
              role="region"
              aria-label="Nutrition information table (scrolls horizontally)"
            >
              <table className="w-full min-w-[460px] border-collapse whitespace-nowrap text-sm font-medium">
                <thead>
                  <tr className="text-left text-xs tracking-[.06em] text-muted">
                    <th scope="col" className="px-[26px] pb-2.5 pt-3.5 font-bold">{nutrition.columns[0]}</th>
                    <th scope="col" className="px-3 pb-2.5 pt-3.5 text-right font-bold">{nutrition.columns[1]}</th>
                    <th scope="col" className="px-3 pb-2.5 pt-3.5 text-right font-bold">{nutrition.columns[2]}</th>
                    <th scope="col" className="pb-2.5 pl-3 pr-[26px] pt-3.5 text-right font-bold">{nutrition.columns[3]}</th>
                  </tr>
                </thead>
                <tbody>
                  {nutrition.rows.map(([k, a, b, c], i) => (
                    <tr key={k} data-reveal="row" style={d(0.35 + i * 0.05)} className="border-t border-gold-text/16">
                      <th scope="row" className={`px-[26px] py-[9px] text-left ${k === 'Protein' ? 'font-extrabold' : 'font-semibold'}`}>
                        {k}
                      </th>
                      <td className="px-3 py-[9px] text-right">{a}</td>
                      <td className="px-3 py-[9px] text-right font-bold">{b}</td>
                      <td className="py-[9px] pl-3 pr-[26px] text-right text-muted">{c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="m-0 border-t border-gold-text/16 px-[26px] pb-5 pt-3.5 text-[11.5px] font-medium leading-normal text-muted">
              {nutrition.footnote}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
