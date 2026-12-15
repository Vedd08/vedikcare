/**
 * WhatsApp Business Platform (Cloud API, set up at business.facebook.com) — docs/whatsapp.md.
 *
 * Every message we send starts the conversation, so Meta only delivers pre-approved *templates*.
 * The template names and their text are in docs/whatsapp.md; the client creates them in
 * WhatsApp Manager, and the code only fills in their {{1}}, {{2}}… values in order.
 *
 * WHATSAPP_ENABLED=false (default): nothing is sent. true: sends with WHATSAPP_TOKEN (a System
 * User's permanent token) from WHATSAPP_PHONE_NUMBER_ID. sendWhatsApp never throws: a WhatsApp
 * problem must never hold up an order, its invoice, its emails or its courier booking.
 */
import { site } from '../src/content/site.js'
import { log } from './http.js'
import { rs } from './invoice-data.js'
import type { OrderRow } from './types.js'

export const TEMPLATES = {
  orderConfirmed: 'vc_order_confirmed',
  orderPacked: 'vc_order_packed',
  orderShipped: 'vc_order_shipped',
  orderDelivered: 'vc_order_delivered',
  cartReminder: 'vc_cart_reminder',
} as const
export type TemplateName = (typeof TEMPLATES)[keyof typeof TEMPLATES]

export type TemplateMessage = {
  template: TemplateName
  /** 10-digit Indian mobile (as stored on orders) */
  mobile: string
  /** {{1}}, {{2}}… of the template body, in order */
  body: string[]
  /** The {{1}} at the end of the template's URL button, if it has one */
  buttonSuffix?: string
}

export type WhatsAppResult =
  | { status: 'sent'; messageId: string }
  | { status: 'disabled' }
  | { status: 'not_configured' }
  /** code: Meta's error code, e.g. 131026 not on WhatsApp, 131050 stopped marketing messages, 132001 template missing */
  | { status: 'failed'; code: number | null; message: string }

export type WhatsAppConfig = { token: string; phoneNumberId: string; apiVersion: string; language: string }

const env = (k: string) => process.env[k]?.trim() || null

export const whatsappEnabled = () => process.env.WHATSAPP_ENABLED === 'true'

export function whatsappConfig(): WhatsAppConfig | null {
  const token = env('WHATSAPP_TOKEN')
  const phoneNumberId = env('WHATSAPP_PHONE_NUMBER_ID')
  if (!token || !phoneNumberId) return null
  return { token, phoneNumberId, apiVersion: env('WHATSAPP_API_VERSION') ?? 'v24.0', language: env('WHATSAPP_TEMPLATE_LANG') ?? 'en' }
}

/** WhatsApp wants the number with its country code and no "+". */
export const waNumber = (mobile: string) => `91${mobile.replace(/\D/g, '').slice(-10)}`

/** WhatsApp rejects template values with newlines, tabs or more than 4 spaces in a row. */
const clean = (s: string) => s.replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, 900) || '-'

/** The Graph API request body for one template message. */
export function templatePayload(m: TemplateMessage, language: string) {
  const components: unknown[] = []
  if (m.body.length) components.push({ type: 'body', parameters: m.body.map((text) => ({ type: 'text', text: clean(text) })) })
  if (m.buttonSuffix !== undefined) components.push({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: m.buttonSuffix }] })
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: waNumber(m.mobile),
    type: 'template',
    template: { name: m.template, language: { code: language }, components },
  }
}

export async function sendWhatsApp(m: TemplateMessage, opts: { cfg?: WhatsAppConfig | null; fetchImpl?: typeof fetch } = {}): Promise<WhatsAppResult> {
  if (!whatsappEnabled()) return { status: 'disabled' }
  const cfg = opts.cfg === undefined ? whatsappConfig() : opts.cfg
  if (!cfg) {
    log('whatsapp_not_configured', { template: m.template })
    return { status: 'not_configured' }
  }
  try {
    const res = await (opts.fetchImpl ?? fetch)(`https://graph.facebook.com/${cfg.apiVersion}/${cfg.phoneNumberId}/messages`, {
      method: 'POST',
      headers: { authorization: `Bearer ${cfg.token}`, 'content-type': 'application/json' },
      body: JSON.stringify(templatePayload(m, cfg.language)),
      signal: AbortSignal.timeout(10_000),
    })
    const data = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { code?: number; message?: string; error_data?: { details?: string } } }
    const id = data.messages?.[0]?.id
    if (res.ok && id) {
      log('whatsapp_sent', { template: m.template })
      return { status: 'sent', messageId: id }
    }
    const code = data.error?.code ?? null
    const message = (data.error?.error_data?.details ?? data.error?.message ?? `HTTP ${res.status}`).slice(0, 200)
    log('whatsapp_failed', { template: m.template, code: code ?? res.status })
    return { status: 'failed', code, message }
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 200) : 'network error'
    log('whatsapp_failed', { template: m.template, code: 'network' })
    return { status: 'failed', code: null, message }
  }
}

/** Meta's error code → what the admin should know (order timeline). */
export function whatsappReason(code: number | null, message: string) {
  switch (code) {
    case 131026:
      return 'Not delivered: this number is not on WhatsApp (or cannot receive the message)'
    case 131050:
      return 'Not delivered: the customer has stopped marketing messages from VedikCare'
    case 131049:
      return 'Not delivered: WhatsApp limits how many business messages a person receives'
    case 132001:
      return 'Template missing or not approved yet in WhatsApp Manager (see docs/whatsapp.md)'
    case 132000:
    case 132012:
      return 'Template values do not match the approved template (see docs/whatsapp.md)'
    case 190:
      return 'WHATSAPP_TOKEN has expired or is invalid: create a new System User token'
    case 131042:
      return 'WhatsApp payment issue: add a payment method in WhatsApp Manager'
    default:
      return `WhatsApp error${code ? ` ${code}` : ''}: ${message}`
  }
}

// ── Messages ─────────────────────────────────────────────────────────────────
const firstName = (o: OrderRow) => o.name.trim().split(/\s+/)[0] || 'there'
const boxes = (n: number) => `${n} ${n === 1 ? 'box' : 'boxes'}`
const isCod = (o: OrderRow) => o.payment_method === 'cod' && o.payment_status === 'cod'

/** vc_order_confirmed — {{1}} first name, {{2}} order no., {{3}} what was ordered, {{4}} amount; button → /order/{{1}} */
export const orderConfirmedMessage = (o: OrderRow): TemplateMessage => ({
  template: TEMPLATES.orderConfirmed,
  mobile: o.mobile,
  body: [firstName(o), o.order_no, `${boxes(o.qty)} of ${site.product.name}`, isCod(o) ? `${rs(o.total_paise)} (cash on delivery)` : `${rs(o.total_paise)} (paid)`],
  buttonSuffix: o.public_token,
})

/**
 * vc_order_packed / vc_order_delivered — {{1}} first name, {{2}} order no.
 * vc_order_shipped — also {{3}} courier and {{4}} tracking number. Each has the /order/{{1}} button.
 */
export function orderStatusMessage(o: OrderRow, to: 'packed' | 'shipped' | 'delivered'): TemplateMessage {
  const base = { mobile: o.mobile, buttonSuffix: o.public_token }
  if (to === 'shipped') return { ...base, template: TEMPLATES.orderShipped, body: [firstName(o), o.order_no, o.courier ?? 'our courier', o.tracking_no ?? '-'] }
  return { ...base, template: to === 'packed' ? TEMPLATES.orderPacked : TEMPLATES.orderDelivered, body: [firstName(o), o.order_no] }
}

/** vc_cart_reminder (Marketing) — no body values; button → /checkout?cart={{1}} with {{1}} = number of boxes. */
export const cartReminderMessage = (mobile: string, qty: number): TemplateMessage => ({
  template: TEMPLATES.cartReminder,
  mobile,
  body: [],
  buttonSuffix: String(qty),
})
