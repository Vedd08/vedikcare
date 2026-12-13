import { loadConfig } from '../server/config.js'
import { json, log } from '../server/http.js'
import { mailTransport, sendMail } from '../server/mail.js'
import { allow, clientIp } from '../server/rate-limit.js'
import { contactFieldErrors, contactSchema, type ContactInput } from '../src/shared/contact.js'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

type Message = ReturnType<typeof contactSchema.parse>

/** The email the VedikCare team receives. Reply-To is the customer, so "Reply" answers them. */
export function contactEmail(m: Message, receivedAt: Date) {
  const when = receivedAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
  const rows: [string, string][] = [
    ['Name', m.name],
    ['Email', m.email],
    ['Mobile', m.mobile || '—'],
    ['Topic', m.topic],
    ['Order no.', m.orderNo || '—'],
    ['Received', `${when} IST`],
  ]
  const subject = `Contact form: ${m.topic} — ${m.name}`.slice(0, 140)
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${m.message}\n\n(Reply to this email to answer ${m.name} directly.)`
  const html = `<div style="font:500 15px/1.6 Montserrat,'Segoe UI',Helvetica,Arial,sans-serif;color:#3B1D10;max-width:600px">
<h2 style="margin:0 0 12px;font:800 22px/1.2 Georgia,serif">New message from the website</h2>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:16px">${rows
    .map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#6E4B30;font-weight:700">${k}</td><td style="padding:4px 0">${esc(v)}</td></tr>`)
    .join('')}</table>
<div style="white-space:pre-wrap;background:#FFFBF6;border:1px solid #E6D6BE;border-radius:12px;padding:16px">${esc(m.message)}</div>
<p style="color:#6E4B30;font-size:13px">Reply to this email to answer ${esc(m.name)} directly.</p></div>`
  return { subject, text, html }
}

/**
 * POST /api/contact { name, email, mobile?, topic, orderNo?, message } — the /contact page.
 * Emails the team (CONTACT_EMAILS, else ADMIN_ALERT_EMAILS) with Reply-To set to the customer.
 *   200 { ok } · 400 field errors · 429 too many messages · 503 no inbox configured
 */
export async function POST(request: Request) {
  try {
    const raw = (await request.json().catch(() => null)) as ContactInput | null
    const parsed = contactSchema.safeParse(raw)
    if (!parsed.success) {
      return json({ error: 'Please check the highlighted fields.', fields: contactFieldErrors(parsed.error) }, { status: 400 })
    }
    // Bots fill the hidden field: answer as if it worked so they learn nothing.
    if (parsed.data.website) {
      log('contact_honeypot')
      return json({ ok: true })
    }

    const to = loadConfig().contactEmails
    // No inbox, or no email service: say so rather than let the message vanish.
    if (!to.length || mailTransport() === 'log') {
      log('contact_no_inbox', { transport: mailTransport() })
      return json({ error: 'Our contact form isn’t available right now. Please email or call us instead.' }, { status: 503 })
    }
    // Fail open: if the rate-limit store is down, a customer's message still gets through.
    const allowed = await allow('contact', clientIp(request), 5, 3600).catch((err: unknown) => {
      log('contact_rate_limit_unavailable', { message: err instanceof Error ? err.message.slice(0, 120) : 'unknown' })
      return true
    })
    if (!allowed) {
      return json({ error: 'You’ve sent several messages already. Please wait an hour, or email us directly.' }, { status: 429 })
    }

    const now = new Date()
    const content = contactEmail(parsed.data, now)
    await sendMail({ to, ...content, replyTo: parsed.data.email, idempotencyKey: `contact-${now.getTime()}-${Math.random().toString(36).slice(2, 10)}` })
    log('contact_sent', { topic: parsed.data.topic })
    return json({ ok: true })
  } catch (err) {
    log('contact_error', { message: err instanceof Error ? err.message.slice(0, 200) : 'unknown' })
    return json({ error: 'Something went wrong sending your message. Please try again, or email us directly.' }, { status: 500 })
  }
}
