import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { isValidPaymentSignature, isValidWebhookSignature } from '../../server/razorpay'

const SECRET = 'unit_test_secret'
const sign = (orderId: string, paymentId: string, secret = SECRET) => createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex')

describe('Razorpay payment signature', () => {
  it('accepts HMAC-SHA256(order_id|payment_id, secret)', () => {
    expect(isValidPaymentSignature('order_ABC123', 'pay_XYZ789', sign('order_ABC123', 'pay_XYZ789'), SECRET)).toBe(true)
  })

  it('rejects a signature made with another secret', () => {
    expect(isValidPaymentSignature('order_ABC123', 'pay_XYZ789', sign('order_ABC123', 'pay_XYZ789', 'other'), SECRET)).toBe(false)
  })

  it('rejects a signature for a different payment or order', () => {
    const sig = sign('order_ABC123', 'pay_XYZ789')
    expect(isValidPaymentSignature('order_ABC123', 'pay_OTHER1', sig, SECRET)).toBe(false)
    expect(isValidPaymentSignature('order_OTHER1', 'pay_XYZ789', sig, SECRET)).toBe(false)
  })

  it('rejects malformed signatures without throwing', () => {
    expect(isValidPaymentSignature('order_ABC123', 'pay_XYZ789', '', SECRET)).toBe(false)
    expect(isValidPaymentSignature('order_ABC123', 'pay_XYZ789', 'abc', SECRET)).toBe(false)
    expect(isValidPaymentSignature('order_ABC123', 'pay_XYZ789', sign('order_ABC123', 'pay_XYZ789').toUpperCase(), SECRET)).toBe(false)
  })
})

describe('Razorpay webhook signature', () => {
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', amount: 223920 } } } })
  const sig = createHmac('sha256', 'whsec_test').update(body).digest('hex')

  it('accepts HMAC-SHA256(raw body, webhook secret)', () => {
    expect(isValidWebhookSignature(body, sig, 'whsec_test')).toBe(true)
  })

  it('rejects a changed body, another secret or a malformed signature', () => {
    expect(isValidWebhookSignature(body.replace('223920', '100'), sig, 'whsec_test')).toBe(false)
    expect(isValidWebhookSignature(body, sig, 'other')).toBe(false)
    expect(isValidWebhookSignature(body, 'nope', 'whsec_test')).toBe(false)
  })
})
