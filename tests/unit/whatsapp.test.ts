import { afterEach, describe, expect, it, vi } from 'vitest'
import { inSendingHours, leadOutcome } from '../../server/cart-reminders'
import type { OrderRow } from '../../server/types'
import { cartReminderMessage, orderConfirmedMessage, orderStatusMessage, sendWhatsApp, templatePayload, waNumber, whatsappReason } from '../../server/whatsapp'
import { cartReminderSchema } from '../../src/shared/cart-reminder'

const cfg = { token: 'EAAG-test', phoneNumberId: '1234567890', apiVersion: 'v24.0', language: 'en' }

const order = (over: Partial<OrderRow> = {}) =>
  ({
    order_no: 'VC-1042',
    public_token: 'tok_abc',
    name: '  Priya   Sharma ',
    mobile: '9876543210',
    qty: 2,
    total_paise: 447840,
    payment_method: 'razorpay',
    payment_status: 'paid',
    courier: 'Shadowfax',
    tracking_no: 'SF123',
    ...over,
  }) as OrderRow

function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = []
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return new Response(JSON.stringify(body), { status })
  }) as unknown as typeof fetch
  return { calls, fetchImpl }
}

describe('WhatsApp messages', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('formats Indian numbers with the country code', () => {
    expect(waNumber('9876543210')).toBe('919876543210')
    expect(waNumber('+91 98765-43210')).toBe('919876543210')
  })

  it('order confirmed: first name, order no., boxes, amount, and the order-page button', () => {
    const m = orderConfirmedMessage(order())
    expect(m.template).toBe('vc_order_confirmed')
    expect(m.body).toEqual(['Priya', 'VC-1042', '2 boxes of VedikCare Protein Powder', '₹4,478.40 (paid)'])
    expect(m.buttonSuffix).toBe('tok_abc')
    expect(orderConfirmedMessage(order({ qty: 1, payment_method: 'cod', payment_status: 'cod' })).body.slice(2)).toEqual(['1 box of VedikCare Protein Powder', '₹4,478.40 (cash on delivery)'])
  })

  it('status updates pick the right template; shipped carries courier + tracking', () => {
    expect(orderStatusMessage(order(), 'packed')).toMatchObject({ template: 'vc_order_packed', body: ['Priya', 'VC-1042'] })
    expect(orderStatusMessage(order(), 'shipped')).toMatchObject({ template: 'vc_order_shipped', body: ['Priya', 'VC-1042', 'Shadowfax', 'SF123'] })
    expect(orderStatusMessage(order(), 'delivered').template).toBe('vc_order_delivered')
  })

  it('builds the Graph API template payload (no newlines in values; URL button index 0)', () => {
    const p = templatePayload({ template: 'vc_order_packed', mobile: '9876543210', body: ['A\nB', ''], buttonSuffix: 'x' }, 'en')
    expect(p).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '919876543210',
      type: 'template',
      template: {
        name: 'vc_order_packed',
        language: { code: 'en' },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: 'A B' }, { type: 'text', text: '-' }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: 'x' }] },
        ],
      },
    })
    // The cart reminder has no body values, only the button.
    expect(templatePayload(cartReminderMessage('9876543210', 3), 'en').template.components).toEqual([{ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: '3' }] }])
  })

  it('sends nothing while WHATSAPP_ENABLED is off', async () => {
    vi.stubEnv('WHATSAPP_ENABLED', 'false')
    const { calls, fetchImpl } = fakeFetch(200, {})
    expect(await sendWhatsApp(cartReminderMessage('9876543210', 1), { cfg, fetchImpl })).toEqual({ status: 'disabled' })
    expect(calls).toHaveLength(0)
  })

  it('reports not_configured when on but the token / phone number id are missing', async () => {
    vi.stubEnv('WHATSAPP_ENABLED', 'true')
    expect(await sendWhatsApp(cartReminderMessage('9876543210', 1), { cfg: null })).toEqual({ status: 'not_configured' })
  })

  it('posts to the phone number id with the bearer token', async () => {
    vi.stubEnv('WHATSAPP_ENABLED', 'true')
    const { calls, fetchImpl } = fakeFetch(200, { messages: [{ id: 'wamid.1' }] })
    expect(await sendWhatsApp(orderConfirmedMessage(order()), { cfg, fetchImpl })).toEqual({ status: 'sent', messageId: 'wamid.1' })
    expect(calls[0]!.url).toBe('https://graph.facebook.com/v24.0/1234567890/messages')
    expect((calls[0]!.init.headers as Record<string, string>).authorization).toBe('Bearer EAAG-test')
  })

  it('never throws: API errors and network errors come back as failed', async () => {
    vi.stubEnv('WHATSAPP_ENABLED', 'true')
    const { fetchImpl } = fakeFetch(400, { error: { code: 131026, message: 'Message undeliverable' } })
    expect(await sendWhatsApp(orderConfirmedMessage(order()), { cfg, fetchImpl })).toEqual({ status: 'failed', code: 131026, message: 'Message undeliverable' })
    const boom = (async () => {
      throw new Error('socket hang up')
    }) as unknown as typeof fetch
    expect(await sendWhatsApp(orderConfirmedMessage(order()), { cfg, fetchImpl: boom })).toMatchObject({ status: 'failed', code: null })
  })

  it('explains common errors for the admin', () => {
    expect(whatsappReason(131026, '')).toMatch(/not on WhatsApp/)
    expect(whatsappReason(132001, '')).toMatch(/Template missing/)
    expect(whatsappReason(999, 'weird')).toBe('WhatsApp error 999: weird')
  })
})

describe('cart reminders', () => {
  it('sends only between 09:00 and 21:00 IST', () => {
    expect(inSendingHours(new Date('2026-12-15T03:29:00Z'))).toBe(false) // 08:59 IST
    expect(inSendingHours(new Date('2026-12-15T03:30:00Z'))).toBe(true) // 09:00 IST
    expect(inSendingHours(new Date('2026-12-15T15:29:00Z'))).toBe(true) // 20:59 IST
    expect(inSendingHours(new Date('2026-12-15T15:30:00Z'))).toBe(false) // 21:00 IST
    expect(inSendingHours(new Date('2026-12-15T21:30:00Z'))).toBe(false) // 03:00 IST
  })

  it('records the outcome: opted out is final, problems on our side are retried', () => {
    expect(leadOutcome({ status: 'sent', messageId: 'w' }).status).toBe('reminded')
    expect(leadOutcome({ status: 'failed', code: 131050, message: '' }).status).toBe('opted_out')
    expect(leadOutcome({ status: 'failed', code: 131026, message: '' }).status).toBe('failed')
    expect(leadOutcome({ status: 'failed', code: 190, message: '' }).status).toBe('waiting')
    expect(leadOutcome({ status: 'failed', code: null, message: 'timeout' }).status).toBe('waiting')
    expect(leadOutcome({ status: 'not_configured' }).status).toBe('waiting')
  })

  it('needs a valid Indian mobile and an explicit yes', () => {
    expect(cartReminderSchema.safeParse({ mobile: '+91 98765 43210', qty: 2, consent: true }).data?.mobile).toBe('9876543210')
    expect(cartReminderSchema.safeParse({ mobile: '9876543210', qty: 2, consent: false }).success).toBe(false)
    expect(cartReminderSchema.safeParse({ mobile: '9876543210', qty: 2 }).success).toBe(false)
    expect(cartReminderSchema.safeParse({ mobile: '1234567890', qty: 2, consent: true }).success).toBe(false)
  })
})
