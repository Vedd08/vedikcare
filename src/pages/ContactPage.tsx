import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { PageMeta } from '../components/layout/PageMeta'
import { SitePage } from '../components/layout/SitePage'
import { d } from '../components/pages/delay'
import { PageIntro, RevealSection } from '../components/pages/PageParts'
import { SiteLink } from '../components/ui/SiteLink'
import { pages } from '../content/pages'
import { site } from '../content/site'
import { emailAltHref, emailHref, telHref, whatsappHref } from '../lib/contact'
import { CONTACT_TOPICS, contactFieldErrors, contactSchema, type ContactField } from '../shared/contact'
import './checkout.css'

const { contact: page } = pages
const { contact, company, policies } = site

type Form = Record<ContactField, string>
const EMPTY: Form = { name: '', email: '', mobile: '', topic: '', orderNo: '', message: '' }
const FIELD_ORDER: ContactField[] = ['name', 'email', 'mobile', 'topic', 'orderNo', 'message']

const paths = {
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  truck: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
}

function Glyph({ d: path }: { d: string }) {
  return (
    <span aria-hidden="true" className="flex size-12 flex-none items-center justify-center rounded-full bg-on-dark">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4A2416" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </span>
  )
}

/** One way to reach us; the value is a link once the client's real detail is in site.ts. */
function Channel({ icon, label, children, delay }: { icon: string; label: string; children: ReactNode; delay: number }) {
  return (
    <li data-reveal="up" style={d(delay)} className="flex items-start gap-4 rounded-[22px] border border-gold/28 bg-card p-5 md:p-6">
      <Glyph d={icon} />
      <div className="min-w-0">
        <p className="m-0 text-xs font-extrabold tracking-[.18em] text-gold-text">{label.toUpperCase()}</p>
        <div className="mt-1.5 break-words text-[15.5px] font-semibold leading-[1.55] text-ink">{children}</div>
      </div>
    </li>
  )
}

const valueLink = 'text-brown underline decoration-gold decoration-2 underline-offset-4 hover:text-cocoa-deep'

/** /contact — ways to reach VedikCare, a message form (→ /api/contact), quick help, company details. */
export default function ContactPage() {
  return (
    <SitePage>
      <PageMeta {...page.meta} path="/contact" />
      <PageIntro crumb="Contact" {...page.hero} />

      <RevealSection aria-label="Contact details and form" className="bg-cream pb-20 md:pb-28">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-10 px-[6%] lg:grid-cols-[1fr_1.25fr] lg:gap-14">
          <div className="flex flex-col gap-8">
            <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
              <Channel icon={paths.mail} label={page.channels.email} delay={0.1}>
                <span className="flex flex-col gap-1">
                  {[
                    [contact.email, emailHref],
                    [contact.emailAlt, emailAltHref],
                  ].map(([address, href]) =>
                    href ? (
                      <a key={address} href={href} className={`${valueLink} self-start`}>
                        {address}
                      </a>
                    ) : (
                      <span key={address}>{address}</span>
                    ),
                  )}
                </span>
                <span className="mt-2 block text-[13.5px] font-medium text-body">
                  {page.channels.person}: <strong className="font-bold text-ink">{contact.person.name}</strong>, {contact.person.role}
                </span>
              </Channel>
              <Channel icon={paths.phone} label={page.channels.phone} delay={0.18}>
                {telHref ? (
                  <>
                    <a href={telHref} className={valueLink}>
                      {contact.phone}
                    </a>
                    {whatsappHref && (
                      <>
                        {' · '}
                        <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={valueLink}>
                          WhatsApp
                        </a>
                      </>
                    )}
                  </>
                ) : (
                  contact.phone
                )}
              </Channel>
              <Channel icon={paths.pin} label={page.channels.address} delay={0.26}>
                <address className="not-italic">
                  {company.marketedBy.name}
                  <br />
                  <span className="font-medium text-body">{company.marketedBy.address}</span>
                </address>
              </Channel>
            </ul>

            <div data-reveal="up" style={d(0.34)} className="on-dark flex flex-col items-start gap-4 rounded-[22px] bg-brown p-6 text-on-dark sm:flex-row sm:items-center md:p-7">
              <div className="flex-1">
                <p className="m-0 font-display text-[22px] font-extrabold text-[#FFF3DA]">{page.channels.track.title}</p>
                <p className="mt-1 text-[14.5px] font-medium text-on-dark-muted">{page.channels.track.text}</p>
              </div>
              <SiteLink
                href={site.trackOrder.href}
                className="whitespace-nowrap rounded-full bg-on-dark px-5 py-3 text-sm font-extrabold text-cocoa-dark no-underline hover:bg-[#FFF3DA]"
              >
                {page.channels.track.cta}
              </SiteLink>
            </div>

            <nav data-reveal="up" style={d(0.42)} aria-labelledby="h-help">
              <h2 id="h-help" className="m-0 text-xs font-extrabold tracking-[.2em] text-gold-text">
                {page.help.title.toUpperCase()}
              </h2>
              <ul className="m-0 mt-3 flex list-none flex-wrap gap-2.5 p-0">
                {page.help.links.map((l) => (
                  <li key={l.label}>
                    <SiteLink
                      href={l.href ?? policies[l.key!]}
                      className="inline-flex rounded-full border border-gold/35 bg-card px-4 py-2 text-[13.5px] font-bold text-ink no-underline transition-colors hover:border-brown hover:bg-on-dark"
                    >
                      {l.label}
                    </SiteLink>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div data-reveal="up" style={d(0.2)}>
            <ContactForm />
          </div>
        </div>
      </RevealSection>

      {/* Company details (Razorpay asks for the legal entity on the contact page) */}
      <RevealSection aria-labelledby="h-company" className="bg-sand py-16 md:py-20">
        <div className="mx-auto max-w-[1440px] px-[6%]">
          <h2 id="h-company" data-reveal="up" className="m-0 text-xs font-extrabold tracking-[.2em] text-gold-text">
            {page.company.title.toUpperCase()}
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-[22px] md:grid-cols-2">
            {[company.marketedBy, company.manufacturedBy].map((c, i) => (
              <div key={c.title} data-reveal="up" style={d(0.1 + i * 0.1)} className="rounded-[22px] border border-gold/28 bg-card p-6 md:p-7">
                <p className="m-0 text-[13px] font-bold text-muted">{c.title}</p>
                <p className="mt-1.5 font-display text-[22px] font-extrabold leading-tight text-ink">{c.name}</p>
                <p className="mt-2 text-[14.5px] font-medium leading-[1.6] text-body">{c.address}</p>
                <p className="mt-2 text-[13px] font-bold text-muted">FSSAI Lic. No. {c.fssai}</p>
              </div>
            ))}
          </div>
        </div>
      </RevealSection>
    </SitePage>
  )
}

/** The message form: checked as you go (after a field is left), and again on the server. */
function ContactForm() {
  const f = page.form
  const uid = useId()
  const id = (k: string) => `${uid}-${k}`
  const formRef = useRef<HTMLFormElement>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<ContactField, string>>>({})
  const [touched, setTouched] = useState<Partial<Record<ContactField, boolean>>>({})
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [formError, setFormError] = useState<string | null>(null)
  const honeypot = useRef<HTMLInputElement>(null)

  const check = (next: Form) => {
    const r = contactSchema.safeParse(next)
    return r.success ? {} : contactFieldErrors(r.error)
  }

  const set = (k: ContactField, v: string) => {
    const next = { ...form, [k]: v }
    setForm(next)
    if (touched[k]) setErrors((e) => ({ ...e, [k]: check(next)[k] }))
  }
  const blur = (k: ContactField) => {
    setTouched((t) => ({ ...t, [k]: true }))
    setErrors((e) => ({ ...e, [k]: check(form)[k] }))
  }

  const focusFirst = (errs: Partial<Record<ContactField, string>>) => {
    const first = FIELD_ORDER.find((k) => errs[k])
    if (first) formRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id(first))}`)?.focus()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (state === 'sending') return
    setFormError(null)
    const errs = check(form)
    setTouched(Object.fromEntries(FIELD_ORDER.map((k) => [k, true])))
    setErrors(errs)
    if (Object.keys(errs).length) {
      focusFirst(errs)
      return
    }
    setState('sending')
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...form, website: honeypot.current?.value ?? '' }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; fields?: Partial<Record<ContactField, string>> }
      if (!res.ok) {
        if (data.fields) {
          setErrors(data.fields)
          focusFirst(data.fields)
        }
        setFormError(data.error ?? 'Something went wrong. Please try again.')
        setState('idle')
        return
      }
      setState('sent')
    } catch {
      setFormError('You seem to be offline. Check your connection and try again.')
      setState('idle')
    }
  }

  if (state === 'sent') {
    return (
      <div role="status" className="co-card co-rise flex flex-col items-start gap-3 !p-8 md:!p-10">
        <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-veg text-white">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12l5 5L20 7" />
          </svg>
        </span>
        <h2 className="m-0 mt-2 font-display text-[28px] font-extrabold leading-tight text-ink">{f.successTitle}</h2>
        <p className="m-0 text-[15.5px] font-medium leading-[1.6] text-body">{f.successText}</p>
        <button
          type="button"
          onClick={() => {
            setForm(EMPTY)
            setTouched({})
            setErrors({})
            setState('idle')
          }}
          className="mt-3 cursor-pointer rounded-full border-2 border-brown bg-transparent px-6 py-3 text-sm font-extrabold text-brown hover:bg-brown hover:text-btn-text"
        >
          {f.another}
        </button>
      </div>
    )
  }

  const field = (k: ContactField) => ({
    id: id(k),
    name: k,
    value: form[k],
    onBlur: () => blur(k),
    'aria-invalid': !!errors[k] || undefined,
    'aria-describedby': errors[k] ? id(`${k}-err`) : undefined,
    className: 'co-inp',
  })
  const err = (k: ContactField) =>
    errors[k] ? (
      <p id={id(`${k}-err`)} className="co-err">
        {errors[k]}
      </p>
    ) : null

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="co-card flex flex-col gap-4 !p-6 md:!p-9" aria-labelledby={id('title')}>
      <div>
        <h2 id={id('title')} className="m-0 font-display text-[28px] font-extrabold leading-tight text-ink">
          {f.title}
        </h2>
        <p className="co-hint mt-1.5 !text-[13px]">{f.note}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={id('name')} className="co-lbl">
            {f.labels.name}
          </label>
          <input {...field('name')} autoComplete="name" onChange={(e) => set('name', e.target.value)} />
          {err('name')}
        </div>
        <div>
          <label htmlFor={id('email')} className="co-lbl">
            {f.labels.email}
          </label>
          <input {...field('email')} type="email" inputMode="email" autoComplete="email" onChange={(e) => set('email', e.target.value)} />
          {err('email')}
        </div>
        <div>
          <label htmlFor={id('mobile')} className="co-lbl">
            {f.labels.mobile}
          </label>
          <input {...field('mobile')} type="tel" inputMode="tel" autoComplete="tel-national" onChange={(e) => set('mobile', e.target.value)} />
          {err('mobile')}
        </div>
        <div>
          <label htmlFor={id('topic')} className="co-lbl">
            {f.labels.topic}
          </label>
          <select {...field('topic')} className="co-inp co-select" onChange={(e) => set('topic', e.target.value)}>
            <option value="" disabled>
              Choose a topic
            </option>
            {CONTACT_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          {err('topic')}
        </div>
      </div>

      <div>
        <label htmlFor={id('orderNo')} className="co-lbl">
          {f.labels.orderNo}
        </label>
        <input
          {...field('orderNo')}
          placeholder={f.placeholders.orderNo}
          autoComplete="off"
          autoCapitalize="characters"
          onChange={(e) => set('orderNo', e.target.value)}
        />
        {err('orderNo')}
      </div>

      <div>
        <label htmlFor={id('message')} className="co-lbl">
          {f.labels.message}
        </label>
        <textarea
          {...field('message')}
          rows={6}
          maxLength={2000}
          placeholder={f.placeholders.message}
          className="co-inp !h-auto resize-y !py-3.5 leading-[1.55]"
          onChange={(e) => set('message', e.target.value)}
        />
        {err('message')}
      </div>

      {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label>
          Website
          <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <p className="m-0 text-[13px] font-medium leading-[1.55] text-muted">
        We use these details only to reply to you. See our{' '}
        <SiteLink href={site.policies.privacy} className="font-bold text-brown underline">
          Privacy notice
        </SiteLink>{' '}
        — including how to see, correct or delete your data.
      </p>

      {formError && (
        <p role="alert" className="m-0 rounded-[14px] bg-[#F6D9D4] px-4 py-3 text-[13.5px] font-semibold text-[#8E2B1F]">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={state === 'sending'}
        className="mt-1 cursor-pointer self-start rounded-full border-0 bg-brown px-8 py-4 text-[15px] font-extrabold text-btn-text transition-colors hover:bg-cocoa-deep disabled:cursor-wait disabled:opacity-70 max-sm:w-full"
      >
        {state === 'sending' ? f.sending : f.submit}
      </button>
    </form>
  )
}
