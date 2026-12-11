import { PageMeta } from '../components/layout/PageMeta'
import { SitePage } from '../components/layout/SitePage'
import * as docs from '../content/legal'
import { site } from '../content/site'

/**
 * A legal page (privacy, shipping, refund, terms) from src/content/legal.ts. Takes the page's name, not
 * the text, so the policy text loads with this lazy chunk instead of the main bundle.
 */
export default function LegalPage({ doc: which }: { doc: 'privacy' | 'shipping' | 'refund' | 'terms' }) {
  const doc = docs[which]
  return (
    <SitePage>
      <PageMeta title={`${doc.title} · ${site.brand.name}`} description={doc.description} path={doc.path} />
      <article className="mx-auto max-w-[820px] px-[6%] pb-20 pt-10 md:pt-14">
        <h1 id="page-title" className="m-0 font-display text-[clamp(34px,4vw,52px)] font-extrabold leading-[1.06]">
          {doc.title}
        </h1>
        <p className="mt-3 text-[14px] font-semibold text-muted">Last updated: {doc.updated}</p>
        {doc.intro.map((p, i) => (
          <p key={i} className="mt-4 text-[16.5px] font-medium leading-[1.7] text-body">
            {p}
          </p>
        ))}

        <nav aria-label="On this page" className="mt-8 rounded-[16px] border border-gold/30 bg-card px-5 py-4">
          <p className="m-0 text-[12px] font-extrabold uppercase tracking-[.16em] text-gold-text">On this page</p>
          <ol className="m-0 mt-2 grid list-none gap-1 p-0 text-[14.5px] font-semibold sm:grid-cols-2">
            {doc.sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-brown underline-offset-[3px] hover:underline">
                  {s.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {doc.sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="mt-10 scroll-mt-24">
            <h2 id={`${s.id}-h`} className="m-0 font-display text-[clamp(22px,2.2vw,28px)] font-extrabold leading-[1.2]">
              {s.heading}
            </h2>
            {s.body.map((b, i) =>
              typeof b === 'string' ? (
                <p key={i} className="mt-3 text-[16px] font-medium leading-[1.7] text-body">
                  {b}
                </p>
              ) : (
                <ul key={i} className="mt-3 flex list-disc flex-col gap-2 pl-6 text-[16px] font-medium leading-[1.65] text-body marker:text-gold">
                  {b.list.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
      </article>
    </SitePage>
  )
}
