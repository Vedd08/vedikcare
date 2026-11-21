import { useRef } from 'react'
import { gsap, useCountUp, useMotion, useSplitReveal } from '../../animations'
import { site } from '../../content/site'
import { Eyebrow } from '../ui/Eyebrow'

const { nutrition: nu } = site

/** Count-up stats + a pack-style nutrition table whose rows stagger in and gold bars fill to scale. */
export function Nutrition() {
  const root = useRef<HTMLElement>(null)
  useCountUp(root)
  useSplitReveal(root, { selector: '[data-nu-title]' })

  useMotion(root, (c) => {
    if (c.reduceMotion || !root.current) return
    const q = gsap.utils.selector(root)

    gsap.from(q('[data-stat]'), {
      autoAlpha: 0,
      y: 40,
      duration: 1.2,
      stagger: 0.1,
      ease: 'expo.out',
      scrollTrigger: { trigger: q('[data-stats]')[0], start: 'top 80%', once: true },
    })
    // Static values (0 g, 1 billion) roll up through a mask instead of counting.
    gsap.from(q('[data-roll]'), {
      yPercent: 110,
      duration: 1.2,
      stagger: 0.15,
      delay: 0.3,
      ease: 'expo.out',
      scrollTrigger: { trigger: q('[data-stats]')[0], start: 'top 80%', once: true },
    })

    const table = q('[data-nu-table]')[0]
    const tl = gsap.timeline({ scrollTrigger: { trigger: table, start: 'top 75%', once: true } })
    tl.from(table, { autoAlpha: 0, y: 40, duration: 1, ease: 'expo.out' })
      .from(q('[data-nu-rule]'), { scaleX: 0, duration: 0.9, ease: 'power3.inOut' }, 0.15)
      .from(q('[data-nu-row]'), { autoAlpha: 0, y: 14, duration: 0.7, stagger: 0.06, ease: 'power3.out' }, 0.3)
      .from(q('[data-nu-bar]'), { scaleX: 0, duration: 1.2, stagger: 0.06, ease: 'expo.out' }, 0.5)
  })

  return (
    <section id="nutrition" ref={root} aria-labelledby="nu-title" className="relative bg-cream py-24 lg:py-36">
      <div className="mx-auto grid max-w-[1440px] gap-16 px-5 sm:px-8 lg:grid-cols-12 lg:gap-8 lg:px-12">
        {/* Stats */}
        <div className="self-start lg:sticky lg:top-28 lg:col-span-6 xl:col-span-6">
          <Eyebrow>{nu.eyebrow}</Eyebrow>
          <h2
            id="nu-title"
            data-nu-title
            className="mt-4 text-[clamp(2.6rem,5.4vw,5rem)] font-normal leading-[0.98] text-cocoa-deep"
          >
            {nu.title}
          </h2>

          <dl data-stats className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 sm:gap-x-10 lg:mt-16">
            {nu.stats.map((s) => (
              <div data-stat key={s.label} className="border-t border-cocoa/15 pt-5">
                <dt className="eyebrow text-cocoa-soft">{s.label}</dt>
                <dd className="mt-3 flex items-baseline gap-2 text-cocoa-deep">
                  <span className="font-display text-[clamp(3.4rem,7vw,6.25rem)] font-light leading-[0.9] tabular-nums">
                    {s.countUp ? (
                      <span data-count={s.value}>{s.value}</span>
                    ) : (
                      <span className="line-mask inline-block align-bottom">
                        <span data-roll className="inline-block">
                          {s.value}
                        </span>
                      </span>
                    )}
                  </span>
                  <span className="max-w-[6rem] text-sm font-semibold leading-tight text-cocoa-soft sm:text-base">
                    {s.unit}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Pack-style table */}
        <div className="lg:col-span-6 lg:col-start-7 xl:col-span-5 xl:col-start-8">
          <figure
            data-nu-table
            className="rounded-[24px] border-[1.5px] border-cocoa bg-warm p-6 shadow-[0_40px_80px_-50px_rgba(43,20,11,0.45)] sm:p-8"
          >
            <figcaption className="flex flex-wrap items-end justify-between gap-2">
              <span className="font-display text-[1.65rem] leading-none text-cocoa-deep">{nu.tableTitle}</span>
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-cocoa-soft">{nu.tableServing}</span>
            </figcaption>
            <div data-nu-rule className="mt-5 h-2 origin-left rounded-full bg-cocoa" />
            <table className="mt-2 w-full border-collapse text-left">
              <caption className="sr-only">
                {nu.tableTitle}, {nu.tableServing}
              </caption>
              <thead className="sr-only">
                <tr>
                  <th scope="col">Nutrient</th>
                  <th scope="col">Amount per serving</th>
                </tr>
              </thead>
              <tbody>
                {nu.rows.map((r) => (
                  <tr data-nu-row key={r.name} className="border-b border-cocoa/12 last:border-b-0">
                    <th
                      scope="row"
                      className={`py-3 pr-4 align-top font-semibold ${r.indent ? 'pl-5 text-[0.88rem] font-medium text-cocoa-soft' : 'text-[0.95rem] text-cocoa-deep'}`}
                    >
                      {r.name}
                      {r.grams !== undefined && (
                        <span aria-hidden className="mt-2 block h-[3px] w-full max-w-[220px] overflow-hidden rounded-full bg-sand">
                          <span
                            data-nu-bar
                            className="block h-full origin-left rounded-full bg-gold"
                            style={{ transform: `scaleX(${r.grams / nu.servingGrams})` }}
                          />
                        </span>
                      )}
                    </th>
                    <td className="whitespace-nowrap py-3 text-right align-top text-[0.95rem] font-bold tabular-nums text-cocoa-deep">
                      {r.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-5 text-[0.78rem] leading-relaxed text-cocoa-soft">{nu.barNote}</p>
          </figure>
        </div>
      </div>
    </section>
  )
}
