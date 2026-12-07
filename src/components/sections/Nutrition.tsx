import { useRef, type CSSProperties } from 'react'
import { countUp, useIsMobile, useParallax, useSectionReveal } from '../../animations'
import { site } from '../../content/site'
import { SectionHeading } from '../ui/SectionHeading'

const { nutrition } = site
const d = (s: number) => ({ '--d': `${s.toFixed(2)}s` }) as CSSProperties

/** Column order: designed on desktop; on mobile Per serve + %RDA come first so they fit without scrolling. */
const DESKTOP_ORDER = [0, 1, 2, 3] as const
const MOBILE_ORDER = [0, 2, 3, 1] as const
const cellTone = ['', '', 'font-bold', 'text-muted']
const cellPad = (j: number) =>
  j === 0 ? 'pl-4 pr-2 md:px-[26px]' : j === 3 ? 'pl-3 pr-4 md:pr-[26px]' : 'px-2 md:px-3'

/**
 * Nutrition: dark cocoa section, 4 stats (24 and 138 count up on enter) and the
 * pack nutrition table (rows cascade 50ms apart; the table scrolls inside its
 * box on narrow screens, where Per serve and %RDA move ahead of Per 100 g).
 * Scroll: a warm glow drifts through the section; stats rise and the table lags (depth).
 */
export function Nutrition() {
  const root = useRef<HTMLElement>(null)
  const order = useIsMobile() ? MOBILE_ORDER : DESKTOP_ORDER
  useSectionReveal(root, (reduce) => {
    root.current
      ?.querySelectorAll<HTMLElement>('[data-count]')
      .forEach((el) => countUp(el, Number(el.dataset.count), { delay: 0.3, duration: 1.3, reduce }))
  })
  useParallax(root)

  return (
    <section
      ref={root}
      id={nutrition.id}
      aria-labelledby="h-nut"
      className="on-dark relative overflow-hidden py-20 text-on-dark md:py-[120px]"
      style={{ background: 'radial-gradient(ellipse 70% 80% at 30% 30%, #5A2C16 0%, #3A1B0E 55%, #2B140B 100%)' }}
    >
      <div
        aria-hidden="true"
        data-parallax="180"
        data-parallax-scale="1.35"
        className="pointer-events-none absolute right-[4%] top-[12%] size-[min(560px,90vw)] rounded-full"
        style={{ background: 'radial-gradient(closest-side, rgba(227,176,122,.16), rgba(227,176,122,0))' }}
      />
      <div className="relative mx-auto flex max-w-[1440px] flex-col gap-12 px-[6%] xl:flex-row xl:items-center xl:gap-[60px]">
        <div className="xl:flex-[1_1_420px]">
          <SectionHeading id="h-nut" eyebrow={nutrition.eyebrow} lines={nutrition.titleLines} accent={nutrition.titleAccent} tone="dark" />
          <dl data-parallax="24" className="m-0 mt-11 grid max-w-[520px] grid-cols-2 gap-x-[30px] gap-y-[34px]">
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
          <div data-parallax="-18" className="overflow-hidden rounded-[26px] bg-[#FBF5EC] text-ink shadow-[0_30px_60px_rgba(0,0,0,.35)]">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-brown px-[26px] py-[18px] text-[#FFF3DA]">
              <h3 className="m-0 text-base font-extrabold tracking-[.06em] md:text-lg">{nutrition.tableTitle}</h3>
              <div className="flex flex-col items-start gap-1.5 sm:items-end">
                <span className="text-xs font-semibold text-gold-light">{nutrition.tableServing}</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-gold-light/40 px-2.5 py-[3px] text-[11px] font-semibold text-on-dark">
                  <span aria-hidden="true" className="font-extrabold text-gold-light">
                    *
                  </span>
                  {nutrition.batchNote}
                </span>
              </div>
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
                    {order.map((c, j) => (
                      <th
                        key={c}
                        scope="col"
                        className={`pb-2.5 pt-3.5 font-bold ${cellPad(j)} ${c === 0 ? '' : 'text-right'}`}
                      >
                        {nutrition.columns[c]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {nutrition.rows.map((row, i) => (
                    <tr key={row[0]} data-reveal="row" style={d(0.35 + i * 0.05)} className="border-t border-gold-text/16">
                      {order.map((c, j) =>
                        c === 0 ? (
                          <th
                            key={c}
                            scope="row"
                            className={`py-[9px] text-left max-md:whitespace-normal ${cellPad(j)} ${row[0] === 'Protein' ? 'font-extrabold' : 'font-semibold'}`}
                          >
                            {row[0]}
                          </th>
                        ) : (
                          <td key={c} className={`py-[9px] text-right ${cellPad(j)} ${cellTone[c]}`}>
                            {row[c]}
                          </td>
                        ),
                      )}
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
