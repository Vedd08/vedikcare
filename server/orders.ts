/**
 * Order operations shared by the API routes, the webhook, the cron job and the seed script.
 * State changes go through the database functions (supabase/migrations) so the rules —
 * never downgrade a paid order, gap-free invoice numbers, valid fulfilment transitions —
 * hold no matter who calls them.
 */
import { loadConfig, type Config } from './config.js'
import { db, INVOICE_BUCKET, must } from './db.js'
import { adminNewOrder, customerConfirmation, statusUpdate } from './emails.js'
import { log } from './http.js'
import { buildInvoiceData } from './invoice-data.js'
import { renderInvoicePdf } from './invoice-pdf.js'
import { sendMail } from './mail.js'
import { autoBookShadowfax, awbFrom, shadowfaxConfig, shadowfaxTrackingUrl } from './shadowfax.js'
import type { InvoiceRow, OrderRow } from './types.js'
import { orderConfirmedMessage, orderStatusMessage, sendWhatsApp, whatsappReason, type WhatsAppResult } from './whatsapp.js'

export async function getOrder(id: string): Promise<OrderRow | null> {
  const { data, error } = await db().from('orders').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(`load order: ${error.message}`)
  return data as OrderRow | null
}

export async function getInvoice(orderId: string): Promise<InvoiceRow | null> {
  const { data, error } = await db().from('invoices').select('*').eq('order_id', orderId).maybeSingle()
  if (error) throw new Error(`load invoice: ${error.message}`)
  return data as InvoiceRow | null
}

async function event(orderId: string, type: string, source: string, detail: Record<string, unknown> = {}, actor?: string) {
  must(await db().from('order_events').insert({ order_id: orderId, type, source, detail, actor: actor ?? null }), 'insert event')
}

const NO_MAIL = 'No email service set up (RESEND_API_KEY is missing)'

const stamp = async (orderId: string, patch: Partial<OrderRow>) => must(await db().from('orders').update(patch).eq('id', orderId), 'update order')

// ── Payment state (database functions) ───────────────────────────────────────
export type MarkPaidInput = {
  orderId: string
  razorpayOrderId: string
  paymentId: string
  amountPaise: number
  currency: string
  method: string | null
  source: 'verify' | 'webhook' | 'seed' | 'test'
}

export async function markPaid(input: MarkPaidInput, cfg: Config = loadConfig()) {
  const result = must(
    await db().rpc('mark_order_paid', {
      p_order: input.orderId,
      p_razorpay_order_id: input.razorpayOrderId,
      p_payment_id: input.paymentId,
      p_amount_paise: input.amountPaise,
      p_currency: input.currency,
      p_method: input.method,
      p_source: input.source,
      p_invoice_series: cfg.invoiceSeries,
      p_invoice_draft: cfg.invoiceDraft,
    }),
    'mark_order_paid',
  ) as 'paid' | 'already_paid' | 'mismatch' | 'not_found'
  log('mark_paid', { result, source: input.source })
  return result
}

export async function markFailed(orderId: string, paymentId: string | null, code: string | null, source: string) {
  return must(await db().rpc('mark_order_failed', { p_order: orderId, p_payment_id: paymentId, p_code: code, p_source: source }), 'mark_order_failed') as
    | 'failed'
    | 'ignored_paid'
    | 'not_found'
}

/** Record / update a refund (webhook). The database recomputes refunded totals and flags credit notes. */
export async function recordRefund(orderId: string, refundId: string, paymentId: string, amountPaise: number, status: string, source: string) {
  return must(
    await db().rpc('record_refund', { p_order: orderId, p_refund_id: refundId, p_payment_id: paymentId, p_amount_paise: amountPaise, p_status: status, p_source: source }),
    'record_refund',
  ) as 'ok' | 'not_found'
}

// ── Invoice PDF ──────────────────────────────────────────────────────────────
const pdfPath = (inv: InvoiceRow) => `${inv.fy}/${inv.invoice_no.replace(/[^A-Za-z0-9-]+/g, '_')}.pdf`

/** Render (or re-render) the invoice PDF, store it privately, save the tax figures. */
export async function generateInvoicePdf(order: OrderRow, inv: InvoiceRow, cfg: Config) {
  const data = buildInvoiceData(order, inv, cfg)
  const pdf = await renderInvoicePdf(data)
  const path = pdfPath(inv)
  must(await db().storage.from(INVOICE_BUCKET).upload(path, pdf, { contentType: 'application/pdf', upsert: true }), 'upload invoice')
  must(
    await db()
      .from('invoices')
      .update({
        pdf_path: path,
        place_of_supply_code: data.stored.placeOfSupplyCode,
        gst_rate_bp: data.stored.rateBp,
        taxable_paise: data.stored.taxable,
        cgst_paise: data.stored.cgst,
        sgst_paise: data.stored.sgst,
        igst_paise: data.stored.igst,
      })
      .eq('id', inv.id),
    'update invoice',
  )
  return { pdf, path }
}

export async function downloadInvoicePdf(inv: InvoiceRow): Promise<Uint8Array | null> {
  if (!inv.pdf_path) return null
  const { data, error } = await db().storage.from(INVOICE_BUCKET).download(inv.pdf_path)
  if (error || !data) return null
  return new Uint8Array(await data.arrayBuffer())
}

export async function invoiceSignedUrl(inv: InvoiceRow, seconds = 300) {
  if (!inv.pdf_path) return null
  const { data, error } = await db().storage.from(INVOICE_BUCKET).createSignedUrl(inv.pdf_path, seconds, { download: `${inv.invoice_no.replace(/\//g, '-')}.pdf` })
  if (error) throw new Error(`sign invoice url: ${error.message}`)
  return data.signedUrl
}

const pdfAttachment = (inv: InvoiceRow, pdf: Uint8Array) => ({ filename: `VedikCare-Invoice-${inv.invoice_no.replace(/\//g, '-')}.pdf`, content: pdf, contentType: 'application/pdf' })

// ── Post-payment steps (each exactly once; safe to call repeatedly) ──────────
/**
 * Invoice PDF → customer email (invoice attached) → admin alert → WhatsApp stub → Shadowfax booking.
 * A lease stops verify + webhook running it at the same time; each step records its *_at,
 * so a retry (cron, or the next webhook delivery) resumes where it stopped.
 */
export async function runPostPayment(orderId: string, cfg: Config = loadConfig()): Promise<'done' | 'busy' | 'not_paid' | 'error'> {
  const claimed = must(await db().rpc('claim_post_payment', { p_order: orderId }), 'claim_post_payment') as boolean
  if (!claimed) return 'busy'
  let order = await getOrder(orderId)
  if (!order || order.payment_status === 'created' || order.payment_status === 'failed' || order.payment_status === 'abandoned') return 'not_paid'
  const inv = await getInvoice(orderId)
  if (!inv) return 'not_paid'
  try {
    let pdf: Uint8Array | null = null
    if (!order.invoice_pdf_at || !inv.pdf_path) {
      pdf = (await generateInvoicePdf(order, inv, cfg)).pdf
      await stamp(orderId, { invoice_pdf_at: new Date().toISOString() })
      await event(orderId, 'invoice_generated', 'system', { invoice_no: inv.invoice_no, draft: inv.is_draft })
      order = (await getOrder(orderId))!
    }
    if (!order.customer_email_at) {
      const fresh = (await getInvoice(orderId))!
      pdf ??= await downloadInvoicePdf(fresh)
      const mail = customerConfirmation(order, fresh, cfg)
      const via = await sendMail({ to: [order.email], ...mail, attachments: pdf ? [pdfAttachment(fresh, pdf)] : [], idempotencyKey: `order-${order.id}-confirmation` })
      if (via === 'log') {
        // No email service: leave customer_email_at empty, so the daily cron sends it once one is set up.
        await event(orderId, 'email_not_sent', 'system', { kind: 'customer_confirmation', reason: NO_MAIL })
      } else {
        await stamp(orderId, { customer_email_at: new Date().toISOString() })
        await event(orderId, 'email_sent', 'system', { kind: 'customer_confirmation', via })
      }
    }
    if (!order.admin_email_at) {
      if (cfg.adminAlertEmails.length) {
        const mail = adminNewOrder(order, inv, cfg)
        const via = await sendMail({ to: cfg.adminAlertEmails, ...mail, idempotencyKey: `order-${order.id}-admin-alert` })
        await event(orderId, via === 'log' ? 'email_not_sent' : 'email_sent', 'system', via === 'log' ? { kind: 'admin_alert', reason: NO_MAIL } : { kind: 'admin_alert', via })
        if (via !== 'log') await stamp(orderId, { admin_email_at: new Date().toISOString() })
      } else {
        await stamp(orderId, { admin_email_at: new Date().toISOString() })
      }
    }
    if (!order.whatsapp_at && cfg.whatsappEnabled) {
      // One attempt: a number that isn't on WhatsApp won't be next time either. Never throws.
      const wa = await sendWhatsApp(orderConfirmedMessage(order))
      await stamp(orderId, { whatsapp_at: new Date().toISOString() })
      await whatsappEvent(orderId, 'order_confirmed', wa)
    }
    // Last, so a courier outage never holds up the invoice or the emails.
    // Never throws: a refusal (e.g. wallet balance) emails the admins; the daily cron retries.
    if (shadowfaxConfig()) await autoBookShadowfax(order, (await getInvoice(orderId)) ?? inv, cfg)
    await stamp(orderId, { post_payment_error: null, post_payment_lock_until: null })
    return 'done'
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 300) : 'unknown error'
    log('post_payment_error', { order_no: order.order_no, message })
    await stamp(orderId, { post_payment_error: message, post_payment_lock_until: null }).catch(() => {})
    await event(orderId, 'post_payment_error', 'system', { message }).catch(() => {})
    return 'error'
  }
}

// ── Fulfilment (admin) ───────────────────────────────────────────────────────
export type Transition = 'packed' | 'shipped' | 'delivered'

export async function advanceFulfilment(orderId: string, to: Transition, actor: string, courier?: string, tracking?: string, cfg: Config = loadConfig(), trackingUrl?: string) {
  // A pasted Shadowfax tracker link → its AWB (tracking and the label need the AWB itself).
  if (tracking && courier && /shadowfax/i.test(courier)) {
    const awb = awbFrom(tracking)
    if (awb !== tracking.trim()) trackingUrl ||= shadowfaxTrackingUrl(awb)
    tracking = awb
  }
  const result = must(
    await db().rpc('advance_fulfilment', { p_order: orderId, p_to: to, p_courier: courier ?? null, p_tracking: tracking ?? null, p_actor: actor }),
    'advance_fulfilment',
  ) as 'ok' | 'not_paid' | 'invalid_transition' | 'tracking_required' | 'not_found'
  if (result !== 'ok') return result
  // Saved before the "shipped" email goes out, so the email can link to it.
  if (to === 'shipped') must(await db().from('orders').update({ tracking_url: trackingUrl || null }).eq('id', orderId).select('id'), 'tracking url')
  await notifyStatus((await getOrder(orderId))!, to, cfg)
  return result
}

/** Email (and WhatsApp, once enabled) the customer that the order is now packed / shipped / delivered. */
export async function notifyStatus(order: OrderRow, to: Transition, cfg: Config) {
  try {
    const mail = statusUpdate(order, to, cfg)
    const via = await sendMail({ to: [order.email], ...mail, idempotencyKey: `order-${order.id}-${to}` })
    await event(order.id, via === 'log' ? 'email_not_sent' : 'email_sent', 'system', via === 'log' ? { kind: `status_${to}`, reason: NO_MAIL } : { kind: `status_${to}`, via })
  } catch (err) {
    // The status change stands; the email can be re-sent from the admin.
    await event(order.id, 'email_failed', 'system', { kind: `status_${to}`, message: err instanceof Error ? err.message.slice(0, 200) : 'error' })
  }
  if (cfg.whatsappEnabled) await whatsappEvent(order.id, `status_${to}`, await sendWhatsApp(orderStatusMessage(order, to))).catch(() => {})
}

/** Record a WhatsApp attempt on the order's timeline (admin). */
async function whatsappEvent(orderId: string, kind: string, r: WhatsAppResult) {
  if (r.status === 'disabled') return
  if (r.status === 'sent') return event(orderId, 'whatsapp_sent', 'system', { kind })
  const reason = r.status === 'not_configured' ? 'WhatsApp is switched on but WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID are missing' : whatsappReason(r.code, r.message)
  return event(orderId, 'whatsapp_failed', 'system', { kind, reason })
}

/** Admin: email the invoice again (regenerating the PDF if it is missing). */
export async function resendInvoice(orderId: string, actor: string, cfg: Config = loadConfig()) {
  const order = await getOrder(orderId)
  if (!order) return 'not_found' as const
  let inv = await getInvoice(orderId)
  if (!inv) return 'no_invoice' as const
  let pdf = await downloadInvoicePdf(inv)
  if (!pdf) {
    pdf = (await generateInvoicePdf(order, inv, cfg)).pdf
    inv = (await getInvoice(orderId))!
  }
  const mail = customerConfirmation(order, inv, cfg, { resent: true })
  const via = await sendMail({ to: [order.email], ...mail, attachments: [pdfAttachment(inv, pdf)], idempotencyKey: `order-${order.id}-resend-${Date.now()}` })
  if (via === 'log') {
    await event(orderId, 'email_not_sent', 'admin', { kind: 'invoice_resent', reason: NO_MAIL }, actor)
    return 'no_mail' as const
  }
  await event(orderId, 'email_sent', 'admin', { kind: 'invoice_resent', via }, actor)
  return 'ok' as const
}
