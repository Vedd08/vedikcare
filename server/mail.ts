/**
 * Transactional email transport.
 *   RESEND_API_KEY set → Resend HTTP API (production), with an idempotency key per message
 *   SMTP_URL set       → plain SMTP (local: Supabase's Mailpit mailbox at smtp://127.0.0.1:54325)
 *   neither            → logged (subject + recipient domain only — no personal data)
 */
import { log } from './http.js'

export type Attachment = { filename: string; content: Uint8Array; contentType: string }
export type Mail = {
  to: string[]
  subject: string
  html: string
  text: string
  attachments?: Attachment[]
  /** Replies go here instead of MAIL_FROM (the contact form: reply straight to the customer). */
  replyTo?: string
  /** Same key → Resend sends at most once (protects against double sends on retries). */
  idempotencyKey: string
}

const from = () => process.env.MAIL_FROM ?? 'VedikCare <orders@localhost>'
const domains = (to: string[]) => to.map((a) => a.split('@')[1] ?? '?').join(',')

async function viaResend(mail: Mail, apiKey: string) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json', 'idempotency-key': mail.idempotencyKey },
    body: JSON.stringify({
      from: from(),
      to: mail.to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      attachments: mail.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString('base64') })),
    }),
    signal: AbortSignal.timeout(15000),
  })
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`)
}

async function viaSmtp(mail: Mail, url: string) {
  const { createTransport } = await import('nodemailer')
  const transport = createTransport(url)
  await transport.sendMail({
    from: from(),
    to: mail.to,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    replyTo: mail.replyTo,
    headers: { 'X-Idempotency-Key': mail.idempotencyKey },
    attachments: mail.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content), contentType: a.contentType })),
  })
}

export type Transport = 'resend' | 'smtp' | 'log'

/** How email goes out here. 'log' = no email service set up: nothing reaches anyone. */
export const mailTransport = (): Transport => (process.env.RESEND_API_KEY ? 'resend' : process.env.SMTP_URL ? 'smtp' : 'log')

/**
 * Send (or, with no email service, only log) an email. Returns the transport used, so callers
 * never record "Email sent" for a message that was only logged.
 */
export async function sendMail(mail: Mail): Promise<Transport> {
  const transport = mailTransport()
  if (!mail.to.length) return transport
  if (transport === 'resend') await viaResend(mail, process.env.RESEND_API_KEY!)
  else if (transport === 'smtp') await viaSmtp(mail, process.env.SMTP_URL!)
  log(transport === 'log' ? 'mail_not_sent' : 'mail_sent', { transport, subject: mail.subject, to_domains: domains(mail.to), attachments: mail.attachments?.length ?? 0 })
  return transport
}
