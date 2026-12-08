import { describe, expect, it } from 'vitest'
import { contactEmail } from '../../routes/contact'
import { contactFieldErrors, contactSchema } from '../../src/shared/contact'

const valid = {
  name: ' Aarav Shah ',
  email: ' Aarav@Example.com ',
  mobile: '+91 98765 43210',
  topic: 'Order or delivery',
  orderNo: 'VC-000321',
  message: 'When will my order be shipped?',
}

describe('contact schema', () => {
  it('accepts a valid message and normalises email + mobile', () => {
    const r = contactSchema.parse(valid)
    expect(r.name).toBe('Aarav Shah')
    expect(r.email).toBe('aarav@example.com')
    expect(r.mobile).toBe('9876543210')
  })

  it('allows an empty mobile and order number', () => {
    expect(contactSchema.safeParse({ ...valid, mobile: '', orderNo: '' }).success).toBe(true)
  })

  it.each([
    ['email', { email: 'not-an-email' }],
    ['mobile', { mobile: '12345' }],
    ['topic', { topic: 'Spam' }],
    ['message', { message: 'hi' }],
    ['name', { name: 'A' }],
  ])('rejects a bad %s with a field error', (field, patch) => {
    const r = contactSchema.safeParse({ ...valid, ...patch })
    expect(r.success).toBe(false)
    if (!r.success) expect(Object.keys(contactFieldErrors(r.error))).toEqual([field])
  })
})

describe('contact email', () => {
  it('escapes what the visitor typed', () => {
    const m = contactSchema.parse({ ...valid, name: 'Eve <script>', message: '<img src=x onerror=alert(1)> hello there' })
    const { html, subject, text } = contactEmail(m, new Date('2026-12-08T06:30:00Z'))
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('&lt;img src=x')
    expect(subject).toBe('Contact form: Order or delivery — Eve <script>')
    expect(text).toContain('Received: 8 Dec 2026, 12:00 pm IST')
  })
})
