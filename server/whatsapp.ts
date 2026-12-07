/**
 * WhatsApp adapter — a stub until the client's WhatsApp Business API account exists.
 * With WHATSAPP_ENABLED=false (default) nothing is sent; with true, the stub only logs
 * (no personal data) so the rest of the flow can be exercised.
 */
import { log } from './http.js'

export type WhatsAppMessage =
  | { kind: 'customer_order_confirmed'; orderNo: string }
  | { kind: 'customer_status'; orderNo: string; status: 'packed' | 'shipped' | 'delivered' }
  | { kind: 'admin_new_order'; orderNo: string }

export async function sendWhatsApp(msg: WhatsAppMessage): Promise<'sent' | 'disabled'> {
  if (process.env.WHATSAPP_ENABLED !== 'true') return 'disabled'
  // TODO: call the WhatsApp Business (Cloud) API with an approved template once the account exists.
  log('whatsapp_stub', { kind: msg.kind, order_no: msg.orderNo })
  return 'sent'
}
