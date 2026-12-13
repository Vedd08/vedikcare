import { afterEach, describe, expect, it, vi } from 'vitest'
import { mailTransport, sendMail } from '../../server/mail'

const mail = { to: ['a@example.com'], subject: 's', html: '<p>h</p>', text: 't', idempotencyKey: 'k' }

describe('sendMail', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('with no email service, reports "log" so nobody records "Email sent"', async () => {
    vi.stubEnv('RESEND_API_KEY', '')
    vi.stubEnv('SMTP_URL', '')
    expect(mailTransport()).toBe('log')
    expect(await sendMail(mail)).toBe('log')
  })

  it('uses Resend when its key is set', () => {
    vi.stubEnv('RESEND_API_KEY', 're_x')
    expect(mailTransport()).toBe('resend')
  })
})
