/**
 * Transactional email templates (table layout + inline styles so they render in Gmail,
 * Outlook and Apple Mail). Brand colours from the site; logos are PNG (email clients
 * don't reliably support WebP). WhatsApp is mentioned only when it is enabled.
 */
import { DIRECTIONS_FOR_USE, site } from '../src/content/site.js'
import type { Config } from './config.js'
import { rs } from './invoice-data.js'
import type { InvoiceRow, OrderRow } from './types.js'

export type EmailContent = { subject: string; html: string; text: string }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const C = { bg: '#F3EADC', card: '#FFFBF6', brown: '#4A2416', ink: '#3B1D10', body: '#5A3B26', muted: '#6E4B30', gold: '#7A5812', green: '#2F6B2E', line: '#E6D6BE' }
const FONT = "Montserrat, 'Segoe UI', Helvetica, Arial, sans-serif"
const SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif"

function layout(cfg: Config, opts: { preheader: string; heading: string; body: string; test: boolean }) {
  const logo = `${cfg.siteUrl}/assets/brand/email/logo-wordmark-cream.png`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(opts.heading)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:${C.card};border-radius:20px;overflow:hidden;border:1px solid ${C.line};">
<tr><td style="background:${C.brown};padding:22px 28px;"><img src="${logo}" alt="VedikCare" height="28" style="display:block;height:28px;width:auto;border:0;"></td></tr>
${opts.test ? `<tr><td style="background:#FBE7B8;padding:8px 28px;font:700 12px ${FONT};color:#6B4A06;">TEST MODE — no real payment was taken.</td></tr>` : ''}
<tr><td style="padding:30px 28px 8px;font:500 15px/1.6 ${FONT};color:${C.body};">
<h1 style="margin:0 0 14px;font:800 26px/1.2 ${SERIF};color:${C.ink};">${opts.heading}</h1>
${opts.body}
</td></tr>
<tr><td style="padding:22px 28px 28px;border-top:1px solid ${C.line};font:500 12px/1.6 ${FONT};color:${C.muted};">
${esc(site.company.marketedBy.name)} · ${esc(site.company.marketedBy.address)}<br>FSSAI Lic. No. ${site.company.marketedBy.fssai}
</td></tr>
</table></td></tr></table></body></html>`
}

const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0 6px;"><tr><td style="background:${C.brown};border-radius:999px;"><a href="${esc(href)}" style="display:inline-block;padding:14px 24px;font:800 15px ${FONT};color:#FFF3DA;text-decoration:none;">${esc(label)}</a></td></tr></table>`

function summaryTable(o: OrderRow) {
  const pct = Math.round((o.discount_paise / (o.unit_mrp_paise * o.qty)) * 100)
  const rows: [string, string, string?][] = [
    [`${site.product.name} — Chocolate · box of 28 sachets × ${o.qty}`, ''],
    ['MRP', rs(o.unit_mrp_paise * o.qty)],
    [`Discount (${pct}%)`, `− ${rs(o.discount_paise)}`, C.green],
    ...((o.coupon_discount_paise ?? 0) > 0 ? [[`Coupon ${o.coupon_code}`, `− ${rs(o.coupon_discount_paise)}`, C.green] as [string, string, string]] : []),
    // Delivery is free (src/shared/pricing.ts); orders placed before that show what they paid.
    ['Delivery', o.shipping_paise > 0 ? rs(o.shipping_paise) : 'Free'],
    ...(o.cod_fee_paise > 0 ? [['Cash on delivery charge', rs(o.cod_fee_paise)] as [string, string]] : []),
  ]
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0;border:1px solid ${C.line};border-radius:14px;">
${rows
  .map(([k, v, color]) =>
    v === ''
      ? `<tr><td colspan="2" style="padding:12px 16px 4px;font:700 14px ${FONT};color:${C.ink};">${esc(k)}</td></tr>`
      : `<tr><td style="padding:9px 16px;font:500 14px ${FONT};color:${C.body};">${esc(k)}</td><td align="right" style="padding:9px 16px;font:600 14px ${FONT};color:${color ?? C.ink};">${esc(v)}</td></tr>`,
  )
  .join('')}
<tr><td style="padding:12px 16px;border-top:1px solid ${C.line};font:800 16px ${FONT};color:${C.ink};">${isCod(o) ? 'To pay on delivery' : 'Paid'}</td><td align="right" style="padding:12px 16px;border-top:1px solid ${C.line};font:800 18px ${FONT};color:${C.ink};">${rs(o.total_paise)}</td></tr>
</table>`
}

/** A cash-on-delivery order that hasn't been delivered (paid) yet. */
const isCod = (o: OrderRow) => o.payment_method === 'cod' && o.payment_status === 'cod'

const address = (o: OrderRow) => [o.name, o.line1, o.line2, o.landmark ? `Near ${o.landmark}` : '', `${o.city}, ${o.state} ${o.pincode}`].filter(Boolean).map(esc).join('<br>')
const orderUrl = (o: OrderRow, cfg: Config) => `${cfg.siteUrl}/order/${o.public_token}`
const firstName = (o: OrderRow) => o.name.trim().split(/\s+/)[0]

export function customerConfirmation(o: OrderRow, inv: InvoiceRow, cfg: Config, { resent = false } = {}): EmailContent {
  const wa = cfg.whatsappEnabled ? ' and on WhatsApp' : ''
  // No GSTIN (GST_REGISTERED=false): a plain invoice, so never call it a GST / tax invoice.
  const inv1 = cfg.gst.registered ? 'GST invoice' : 'invoice'
  const inv2 = cfg.gst.registered ? 'GST tax invoice' : 'invoice'
  const subject = resent ? `Your VedikCare ${inv1} — ${o.order_no}` : `Order ${o.order_no} confirmed — your ${inv1} is attached`
  const body = `
<p style="margin:0;">${
    resent
      ? `As requested, here is your ${inv2} again.`
      : isCod(o)
        ? `Thank you, ${esc(firstName(o))}! Your cash-on-delivery order is confirmed. Please keep <strong style="color:${C.ink};">${rs(o.total_paise)}</strong> ready for the courier.`
        : `Thank you, ${esc(firstName(o))}! We’ve received your payment and your order is confirmed.`
  }</p>
<p style="margin:12px 0 0;font:800 11px ${FONT};letter-spacing:.18em;color:${C.gold};">ORDER ${esc(o.order_no)} · INVOICE ${esc(inv.invoice_no)}</p>
${summaryTable(o)}
<p style="margin:18px 0 0;font:800 11px ${FONT};letter-spacing:.18em;color:${C.gold};">DELIVER TO</p>
<p style="margin:6px 0 0;">${address(o)}</p>
<p style="margin:16px 0 0;">Your ${inv2} (${esc(inv.invoice_no)}) is attached as a PDF. We’ll email you${wa} when your box is packed and shipped.</p>
${button(orderUrl(o, cfg), 'View your order')}`
  const text = `${resent ? `Your ${inv2} is attached.` : `Thank you, ${firstName(o)}! Your order ${o.order_no} is confirmed.`}
Invoice ${inv.invoice_no} (PDF attached). ${isCod(o) ? `Cash on delivery: pay ${rs(o.total_paise)} to the courier.` : `Paid ${rs(o.total_paise)}.`}
Deliver to: ${o.name}, ${o.line1}, ${o.line2}, ${o.city}, ${o.state} ${o.pincode}
View your order: ${orderUrl(o, cfg)}`
  return { subject, text, html: layout(cfg, { preheader: `Order ${o.order_no} · ${rs(o.total_paise)} · invoice attached`, heading: resent ? `Your ${inv1}` : 'Your order is confirmed', body, test: o.is_test }) }
}

export function adminNewOrder(o: OrderRow, inv: InvoiceRow | null, cfg: Config): EmailContent {
  const place = `${o.city}, ${o.state}`
  const cod = isCod(o)
  const subject = `New ${cod ? 'COD ' : ''}order ${o.order_no} · ${rs(o.total_paise)} · ${place}`
  const admin = `${cfg.siteUrl}/admin/orders?order=${encodeURIComponent(o.order_no)}`
  const body = `
<p style="margin:0;">${cod ? `A new <strong style="color:${C.ink};">cash-on-delivery</strong> order is ready to pack. The courier collects ${esc(rs(o.total_paise))}.` : 'A new paid order is ready to pack.'}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 0;border:1px solid ${C.line};border-radius:14px;">
${[
  ['Order', o.order_no],
  ['Amount', `${rs(o.total_paise)} (qty ${o.qty})`],
  ...(o.coupon_code ? [['Coupon', `${o.coupon_code} · − ${rs(o.coupon_discount_paise)}`]] : []),
  ['Customer', o.gstin ? `${o.name} · ${o.business_name} (GSTIN ${o.gstin})` : o.name],
  ['Phone', `+91 ${o.mobile}`],
  ['Email', o.email],
  ['Ship to', `${o.line1}, ${o.line2}, ${o.city}, ${o.state} ${o.pincode}`],
  ['Payment', cod ? `Cash on delivery · collect ${rs(o.total_paise)} (incl. ${rs(o.cod_fee_paise)} COD charge)` : `${o.payment_method ?? 'Razorpay'} · ${o.razorpay_payment_id ?? '—'}`],
  ['Invoice', inv?.invoice_no ?? '—'],
]
  .map(([k, v]) => `<tr><td valign="top" style="padding:8px 16px;font:700 13px ${FONT};color:${C.muted};white-space:nowrap;">${esc(k)}</td><td style="padding:8px 16px;font:500 14px ${FONT};color:${C.ink};">${esc(v)}</td></tr>`)
  .join('')}
</table>
${button(admin, 'Open in admin')}`
  const text = `New ${cod ? 'cash-on-delivery' : 'paid'} order ${o.order_no} — ${rs(o.total_paise)} (qty ${o.qty}) — ${place}\nOpen in admin: ${admin}`
  return { subject, text, html: layout(cfg, { preheader: `${rs(o.total_paise)} · ${place}`, heading: `New order ${esc(o.order_no)}`, body, test: o.is_test }) }
}

export function statusUpdate(o: OrderRow, status: 'packed' | 'shipped' | 'delivered', cfg: Config): EmailContent {
  const copy = {
    packed: { subject: `Your VedikCare order ${o.order_no} is packed`, heading: 'Packed with care', line: 'Your box of 28 sealed sachets has been packed and will be handed to the courier soon.' },
    shipped: { subject: `Your VedikCare order ${o.order_no} has shipped`, heading: 'On its way!', line: 'Your order has shipped.' },
    delivered: { subject: `Your VedikCare order ${o.order_no} was delivered`, heading: 'Delivered — enjoy!', line: 'Your order has been delivered. Tear, pour, shake — enjoy your first serve.' },
  }[status]
  const trackUrl = status === 'shipped' && o.tracking_url?.startsWith('https://') ? o.tracking_url : null
  const tracking =
    status === 'shipped' && o.courier && o.tracking_no
      ? `<p style="margin:14px 0 0;padding:14px 16px;border-radius:14px;background:#F3EADC;"><strong style="color:${C.ink};">${esc(o.courier)}</strong><br>Tracking number: <strong style="color:${C.ink};">${esc(o.tracking_no)}</strong></p>${trackUrl ? `${button(trackUrl, `Track your parcel on ${o.courier}`)}<p style="margin:0;font-size:13px;color:${C.muted};">${esc(o.courier)} may ask for an OTP: it’s sent by SMS to the mobile number on your order (+91 ••••••${esc(o.mobile.slice(-4))}).</p>` : ''}`
      : ''
  const howTo =
    status === 'delivered'
      ? `<p style="margin:16px 0 0;font:800 11px ${FONT};letter-spacing:.18em;color:${C.gold};">DIRECTION FOR USE</p><ol style="margin:6px 0 0;padding-left:20px;">${DIRECTIONS_FOR_USE.map((d) => `<li style="margin:4px 0;">${esc(d)}</li>`).join('')}</ol>`
      : ''
  const body = `<p style="margin:0;">Hi ${esc(firstName(o))},</p><p style="margin:8px 0 0;">${copy.line}</p>${tracking}${howTo}
<p style="margin:14px 0 0;font:800 11px ${FONT};letter-spacing:.18em;color:${C.gold};">ORDER ${esc(o.order_no)}</p>
${button(orderUrl(o, cfg), 'View your order')}`
  const text = `Hi ${firstName(o)},
${copy.line}${status === 'shipped' && o.tracking_no ? `\n${o.courier} · tracking ${o.tracking_no}${trackUrl ? `\nTrack your parcel: ${trackUrl}\n(${o.courier} may ask for an OTP, sent by SMS to +91 ••••••${o.mobile.slice(-4)}.)` : ''}` : ''}${
    status === 'delivered' ? `\n\nDirection for use:\n${DIRECTIONS_FOR_USE.map((d, i) => `${i + 1}. ${d}`).join('\n')}` : ''
  }\nOrder ${o.order_no}: ${orderUrl(o, cfg)}`
  return { subject: copy.subject, text, html: layout(cfg, { preheader: copy.line, heading: copy.heading, body, test: o.is_test }) }
}

/** To the admin alert list: the courier reports a problem (returned to origin, cancelled, lost, undelivered…). */
export function adminCourierProblem(o: OrderRow, status: string, cfg: Config): EmailContent {
  const admin = `${cfg.siteUrl}/admin/orders?order=${encodeURIComponent(o.order_no)}`
  const subject = `Delivery problem on ${o.order_no}: ${status}`
  const body = `
<p style="margin:0;">The courier reported <strong style="color:${C.ink};">${esc(status)}</strong> for order ${esc(o.order_no)}.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 0;border:1px solid ${C.line};border-radius:14px;">
${[
  ['Order', o.order_no],
  ['Customer', `${o.name} · +91 ${o.mobile}`],
  ['Ship to', `${o.city}, ${o.state} ${o.pincode}`],
  ['Courier', [o.courier, o.tracking_no].filter(Boolean).join(' · ') || '—'],
]
  .map(([k, v]) => `<tr><td valign="top" style="padding:8px 16px;font:700 13px ${FONT};color:${C.muted};white-space:nowrap;">${esc(k)}</td><td style="padding:8px 16px;font:500 14px ${FONT};color:${C.ink};">${esc(v)}</td></tr>`)
  .join('')}
</table>
<p style="margin:14px 0 0;">Check the shipment in Shadowfax 360 (NDR / RTO) and contact the customer if needed.</p>
${button(admin, 'Open in admin')}`
  const text = `Delivery problem on ${o.order_no}: ${status}\nCheck the shipment in Shadowfax 360 and contact the customer if needed.\nOpen in admin: ${admin}`
  return { subject, text, html: layout(cfg, { preheader: `${o.order_no}: ${status}`, heading: 'Delivery problem', body, test: o.is_test }) }
}

/** The site could not book the courier / pickup (usually: wallet balance too low). */
export function adminShipFailed(o: OrderRow, reason: string, cfg: Config): EmailContent {
  const admin = `${cfg.siteUrl}/admin/orders?order=${encodeURIComponent(o.order_no)}`
  const wallet = /balance|recharge|wallet|insufficient/i.test(reason)
  const subject = `Courier not booked for ${o.order_no}${wallet ? ' — recharge the Shadowfax wallet' : ''}`
  const body = `
<p style="margin:0;">Order ${esc(o.order_no)} is paid, but the courier and pickup could not be booked automatically.</p>
<p style="margin:14px 0 0;">Shadowfax said: <strong style="color:${C.ink};">${esc(reason)}</strong></p>
<p style="margin:14px 0 0;">${
    wallet
      ? 'Recharge the wallet in Shadowfax 360, then press “Book courier &amp; pickup” on the order in admin.'
      : 'Press “Book courier &amp; pickup” on the order in admin to try again (the site also retries once a day).'
  }</p>
${button(admin, 'Open in admin')}`
  const text = `Courier not booked for ${o.order_no}.\nShadowfax said: ${reason}\nOpen in admin: ${admin}`
  return { subject, text, html: layout(cfg, { preheader: `${o.order_no}: ${reason}`, heading: 'Courier not booked', body, test: o.is_test }) }
}

/** "Forgot your order number?" on /track: the customer's recent orders, each with its order-page link. */
export function orderLinks(orders: Pick<OrderRow, 'order_no' | 'created_at' | 'total_paise' | 'public_token' | 'name' | 'is_test'>[], cfg: Config): EmailContent {
  const first = orders[0]!
  const date = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })
  const url = (o: (typeof orders)[number]) => `${cfg.siteUrl}/order/${o.public_token}`
  const one = orders.length === 1
  const subject = one ? `Your VedikCare order number: ${first.order_no}` : `Your VedikCare orders: ${orders.map((o) => o.order_no).join(', ')}`
  const list = orders
    .map(
      (o) => `<tr><td style="padding:12px 16px;border-top:1px solid ${C.line};"><strong style="font:800 16px ${FONT};color:${C.ink};">${esc(o.order_no)}</strong><br><span style="font:500 13px ${FONT};color:${C.muted};">${esc(date(o.created_at))} · ${esc(rs(o.total_paise))}</span></td>
<td align="right" style="padding:12px 16px;border-top:1px solid ${C.line};"><a href="${esc(url(o))}" style="font:800 14px ${FONT};color:${C.brown};">View order</a></td></tr>`,
    )
    .join('')
  const body = `<p style="margin:0;">Hi ${esc(first.name.trim().split(/\s+/)[0] ?? '')}, you asked for your order ${one ? 'number' : 'numbers'}. ${one ? 'Here it is' : 'Here are your recent orders'} — open ${one ? 'it' : 'one'} to see where your box is.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 0;border:1px solid ${C.line};border-radius:14px;border-top:0;">${list}</table>
${one ? button(url(first), 'View your order') : ''}
<p style="margin:14px 0 0;font-size:13px;color:${C.muted};">Didn’t ask for this? You can ignore this email — only you can open these links.</p>`
  const text = `Your VedikCare ${one ? 'order' : 'orders'}:\n${orders.map((o) => `${o.order_no} (${date(o.created_at)}, ${rs(o.total_paise)}): ${url(o)}`).join('\n')}`
  return { subject, text, html: layout(cfg, { preheader: orders.map((o) => o.order_no).join(', '), heading: one ? 'Your order number' : 'Your orders', body, test: orders.every((o) => o.is_test) }) }
}

/** Sign-in code for the shop (routes/account/code.ts). */
export function loginCode(code: string, cfg: Config): EmailContent {
  const body = `<p style="margin:0;">Enter this code on the VedikCare website to sign in. It works for 10 minutes.</p>
<p style="margin:18px 0;font:800 34px/1.2 ${FONT};letter-spacing:.22em;color:${C.ink};">${esc(code)}</p>
<p style="margin:14px 0 0;font-size:13px;color:${C.muted};">Never share this code, not even with us or the courier. If you didn’t ask for it, ignore this email.</p>`
  const text = `Your VedikCare sign-in code is ${code}. It works for 10 minutes.\nNever share this code. If you didn’t ask for it, ignore this email.`
  // The code stays out of the subject: subjects are logged (server/mail.ts).
  return { subject: 'Your VedikCare sign-in code', text, html: layout(cfg, { preheader: `${code} is your sign-in code`, heading: 'Your sign-in code', body, test: false }) }
}
