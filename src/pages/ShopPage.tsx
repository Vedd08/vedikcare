import { PageMeta } from '../components/layout/PageMeta'
import { SitePage } from '../components/layout/SitePage'
import { d } from '../components/pages/delay'
import { Crumbs, RevealSection } from '../components/pages/PageParts'
import { Nutrition } from '../components/sections/Nutrition'
import { Shop } from '../components/sections/Shop'
import { Icon } from '../components/ui/Icon'
import { SectionHeading } from '../components/ui/SectionHeading'
import { SiteLink } from '../components/ui/SiteLink'
import { pages } from '../content/pages'
import { site } from '../content/site'

const { shop } = pages
const { howTo, policies } = site

/** /shop — the product with price and quantity, its details, nutrition, ordering info and FAQs. */
export default function ShopPage() {
  return (
    <SitePage>
      <PageMeta {...shop.meta} path="/shop" type="product" />
      <div className="mx-auto max-w-[1440px] px-[6%] pt-6 md:pt-8">
        <Crumbs current={shop.crumbs} />
      </div>
      <Shop page />

      {/* Highlights */}
      <RevealSection aria-label="Highlights" className="bg-cream pb-20 md:pb-24">
        <ul className="mx-auto my-0 grid max-w-[1440px] list-none grid-cols-2 gap-3.5 px-[6%] lg:grid-cols-4 lg:gap-[22px]">
          {shop.highlights.map((h, i) => (
            <li
              key={h.small}
              data-reveal="up"
              style={d(0.1 + i * 0.08)}
              className="flex flex-col items-start gap-3 rounded-[22px] border border-gold/28 bg-card p-5 sm:flex-row sm:items-center md:p-6"
            >
              <span data-pop style={d(0.3 + i * 0.08)} className="flex size-12 flex-none items-center justify-center rounded-full bg-on-dark">
                <Icon name={h.icon} size={24} />
              </span>
              <span>
                <span className="block text-[22px] font-extrabold leading-tight text-ink">{h.big}</span>
                <span className="block text-[13px] font-semibold text-muted">{h.small}</span>
              </span>
            </li>
          ))}
        </ul>
      </RevealSection>

      {/* Details + how to use */}
      <RevealSection aria-labelledby="h-details" className="bg-sand py-20 md:py-28">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-12 px-[6%] lg:grid-cols-[1.35fr_1fr] lg:gap-16">
          <div>
            <SectionHeading id="h-details" eyebrow={shop.details.eyebrow} lines={shop.details.titleLines} accent={shop.details.titleAccent} />
            <dl data-reveal="up" style={d(0.2)} className="m-0 mt-10 overflow-hidden rounded-[22px] border border-gold/28 bg-card">
              {shop.details.rows.map(([k, v], i) => (
                <div key={k} className={`grid grid-cols-1 gap-1 px-5 py-3.5 sm:grid-cols-[180px_1fr] sm:gap-6 md:px-7 ${i ? 'border-t border-gold/20' : ''}`}>
                  <dt className="text-[13px] font-extrabold uppercase tracking-[.08em] text-gold-text">{k}</dt>
                  <dd className="m-0 text-[15px] font-semibold leading-[1.55] text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="flex flex-col gap-6 lg:pt-[118px]">
            <div data-reveal="up" style={d(0.3)} className="rounded-[22px] bg-brown p-7 text-on-dark md:p-8 on-dark">
              <h3 className="m-0 text-xs font-extrabold tracking-[.2em] text-gold-light">{shop.details.howTitle.toUpperCase()}</h3>
              <ol className="m-0 mt-5 flex list-none flex-col gap-5 p-0">
                {howTo.steps.map((s) => (
                  <li key={s.num} className="flex gap-4">
                    <span aria-hidden="true" data-num={s.num} className="font-display text-[30px] font-extrabold leading-none text-gold-light" />
                    <span>
                      <span className="block text-[17px] font-bold text-[#FFF3DA]">{s.title}</span>
                      <span className="mt-1 block text-[14.5px] font-medium leading-[1.55] text-on-dark-muted">{s.text}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div data-reveal="up" style={d(0.4)} className="rounded-[22px] border border-gold/28 bg-card p-7 md:p-8">
              <h3 className="m-0 text-xs font-extrabold tracking-[.2em] text-gold-text">{shop.details.whenTitle.toUpperCase()}</h3>
              <ul className="m-0 mt-4 flex list-none flex-col gap-3.5 p-0">
                {howTo.when.map((w) => (
                  <li key={w.title}>
                    <span className="block text-[15.5px] font-bold text-ink">{w.title}</span>
                    <span className="block text-[14px] font-medium text-body">{w.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </RevealSection>

      <Nutrition />

      {/* Ordering */}
      <RevealSection aria-labelledby="h-ordering" className="bg-cream py-20 md:py-28">
        <div className="mx-auto max-w-[1440px] px-[6%]">
          <SectionHeading id="h-ordering" eyebrow={shop.delivery.eyebrow} lines={shop.delivery.titleLines} accent={shop.delivery.titleAccent} />
          <ul className="m-0 mt-12 grid list-none grid-cols-1 gap-[22px] p-0 md:grid-cols-3">
            {shop.delivery.items.map((item, i) => (
              <li key={item.title} data-reveal="up" style={d(0.15 + i * 0.1)} className="card rounded-[26px] border border-gold/28 bg-card px-[26px] py-7">
                <span aria-hidden="true" data-num={`0${i + 1}`} className="font-display text-[34px] font-extrabold italic leading-none text-gold" />
                <h3 className="mt-4 text-[20px] font-bold text-ink">{item.title}</h3>
                <p className="mt-2 text-[15px] font-medium leading-[1.6] text-body">{item.text}</p>
              </li>
            ))}
          </ul>
          <ul data-reveal="up" style={d(0.4)} className="m-0 mt-8 flex list-none flex-wrap gap-x-7 gap-y-3 p-0">
            {shop.delivery.links.map((l) => (
              <li key={l.label}>
                <SiteLink href={l.href ?? policies[l.key!]} className="text-[15px] font-bold text-brown underline decoration-gold decoration-2 underline-offset-4 hover:text-cocoa-deep">
                  {l.label} →
                </SiteLink>
              </li>
            ))}
          </ul>
        </div>
      </RevealSection>

      {/* FAQs */}
      <RevealSection id={shop.faq.id} aria-labelledby="h-faq" className="bg-sand py-20 md:py-28">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-[6%] lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <div>
            <SectionHeading id="h-faq" eyebrow={shop.faq.eyebrow} lines={shop.faq.titleLines} accent={shop.faq.titleAccent} />
            <p data-reveal="up" style={d(0.25)} className="mt-6">
              <SiteLink href={shop.faq.more.href} className="text-[15px] font-bold text-brown underline decoration-gold decoration-2 underline-offset-4 hover:text-cocoa-deep">
                {shop.faq.more.label}
              </SiteLink>
            </p>
          </div>
          <div data-reveal="up" style={d(0.2)} className="flex flex-col gap-3">
            {shop.faq.items.map((f) => (
              <details key={f.q} className="faq-item group rounded-[20px] border border-gold/28 bg-card open:shadow-[0_14px_32px_rgba(74,36,22,.08)]">
                <summary className="flex items-center justify-between gap-4 px-6 py-5 text-[16.5px] font-bold text-ink">
                  {f.q}
                  <span
                    aria-hidden="true"
                    className="faq-plus flex size-8 flex-none items-center justify-center rounded-full bg-on-dark text-xl font-semibold leading-none text-brown"
                  >
                    +
                  </span>
                </summary>
                <p className="faq-answer m-0 px-6 pb-6 text-[15px] font-medium leading-[1.65] text-body">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </RevealSection>
    </SitePage>
  )
}
