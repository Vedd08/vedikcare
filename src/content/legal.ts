/**
 * Legal pages (rendered by src/pages/LegalPage.tsx). Plain language, short sections.
 *
 * Privacy notice: written for India's Digital Personal Data Protection Act, 2023 and the DPDP
 * Rules, 2025 (notice: Rule 3; security: Rule 6; breach: Rule 7; retention: Rule 8; contact: Rule 9;
 * rights and grievances: Rules 13–14), and the Consumer Protection (E-Commerce) Rules, 2020
 * (grievance officer). It describes what this site actually does: keep it in step with the code
 * (server/create-order.ts, server/shadowfax.ts, server/mail.ts, server/whatsapp.ts, server/cart-reminders.ts,
 * routes/contact.ts, the daily cron). The WhatsApp parts appear only while WHATSAPP_ENABLED is on.
 * Shipping, refund and terms: sensible defaults the client accepted ("use defaults", 11 Dec 2026),
 * kept in step with the checkout (live Shadowfax rates, Gujarat-only while not GST-registered,
 * optional cash on delivery, /track).
 * TODO (client): review with their advisor; add the grievance officer's phone once supplied.
 */
import { COD_ENABLED, GUJARAT_ONLY, META_PIXEL_ID, WHATSAPP_ENABLED } from '../lib/features.js'
import { COD_FEE_PAISE, formatPaise, site } from './site.js'

export type LegalBlock = string | { list: string[] }
export type LegalSection = { id: string; heading: string; body: LegalBlock[] }
export type LegalDoc = { path: string; title: string; description: string; updated: string; intro: string[]; sections: LegalSection[] }

const company = site.company.marketedBy
const email = site.contact.email
const officer = site.contact.person
const WA = WHATSAPP_ENABLED
/** Advertising cookies (Meta Pixel): described only while a Pixel ID is set. */
const PIXEL = META_PIXEL_ID !== ''
/** Shown only once a real number is set in site.ts. */
const phone = /^\[.*\]$/.test(site.contact.phone.trim()) ? null : site.contact.phone

export const privacy: LegalDoc = {
  path: site.policies.privacy,
  title: 'Privacy notice',
  description: `How ${site.brand.name} collects, uses, shares and protects your personal data, and your rights under India’s Digital Personal Data Protection Act, 2023.`,
  updated: '19 December 2026',
  intro: [
    `${company.name} (“${site.brand.name}”, “we”, “us”) runs this website and sells ${site.product.name}. This notice explains, in plain words, what personal data we collect when you use the website, why, who we share it with, how long we keep it, and how you can exercise your rights under the Digital Personal Data Protection Act, 2023 (“DPDP Act”) and the rules made under it.`,
    `We collect only what we need to sell and deliver your order and to answer your questions. We do not sell your data, ${PIXEL ? 'we use advertising cookies only if you allow them' : 'we do not use advertising or tracking cookies'}, and ${WA ? 'the only marketing message we send is a WhatsApp reminder about your cart, and only if you ask for it' : 'we do not send marketing messages'}.`,
  ],
  sections: [
    {
      id: 'who',
      heading: '1. Who is responsible for your data',
      body: [
        `${company.name}, ${company.address}, is the Data Fiduciary for the personal data described here: we decide why and how it is used.`,
        `Questions, requests and complaints about your personal data: ${officer.name} (${officer.role}), Grievance Officer — ${email}${phone ? `, ${phone}` : ''}.`,
      ],
    },
    {
      id: 'what',
      heading: '2. What we collect, and why',
      body: [
        'When you place an order:',
        {
          list: [
            `Name, email address, mobile number and delivery address (house, area, landmark, city, state, pincode) — to create your order, deliver it, send your invoice and order updates${WA ? ' (by email and on WhatsApp)' : ''}, and contact you about the delivery.`,
            'What you ordered, the amounts, any coupon you used, and the payment method and payment reference from our payment gateway — to take payment, issue your invoice, handle refunds and keep the accounts the law requires.',
            'Delivery status from our courier — to show you where your parcel is.',
          ],
        },
        'When you sign in: your email address, to send you a one-time code and show you your own orders. There is no password.',
        'We never see or store your card, UPI or bank details: you enter them on Razorpay’s secure payment page, and Razorpay handles them under its own privacy policy.',
        ...(GUJARAT_ONLY
          ? ['When you send us an order request on WhatsApp from outside Gujarat: your name, mobile number, email address, delivery address and how many boxes you want — only to reply to you about that request. You send this message yourself, through WhatsApp.']
          : []),
        'When you use the contact form: your name, email address, optional mobile number and order number, and your message — only to reply to you and help with your request.',
        ...(WA
          ? [
              'When you ask for a cart reminder (“Remind me” in the cart): your WhatsApp number, how many boxes are in your cart, and when you agreed and to what — only to send you one WhatsApp reminder about that cart. If you order before then, we send nothing.',
            ]
          : []),
        ...(PIXEL
          ? [
              'If you allow ad cookies: which shop pages you open, whether you add our product to your cart, start checkout or order, the order number and value, and technical details such as your IP address, browser and Meta’s cookie ID — to measure our Facebook and Instagram ads and show our ads to people likely to be interested. We do not send Meta your name, mobile number, email or address this way.',
            ]
          : []),
        'When you check delivery for a pincode: the pincode only, to show whether we deliver there and when. It is not linked to you.',
        'To keep the website safe, our servers briefly record technical details such as your IP address to stop abuse (for example, too many attempts in a short time). These records are stored in a form that does not reveal the address and are deleted within two days.',
      ],
    },
    {
      id: 'basis',
      heading: '3. Why we are allowed to use it',
      body: [
        'You give us your details yourself so that we can sell and deliver your order or answer your message. Under the DPDP Act we may use them for that purpose (Section 7(a)), and to meet legal obligations such as keeping tax and accounting records (Section 7).',
        ...(PIXEL
          ? ['Ad cookies are used only with your consent (Section 6), which you give by tapping “Allow”. You can withdraw it at any time, as easily: tap “Ad cookies” at the bottom of the page, then “No thanks”. The shop works the same without them.']
          : []),
        ...(WA
          ? [
              'The WhatsApp cart reminder is sent only with your consent (Section 6), which you give by tapping “Remind me” in the cart. You can withdraw it at any time, as easily: tap “Don’t remind me” in the cart, stop or block messages from VedikCare in WhatsApp, or write to us. Order updates on WhatsApp are part of delivering your order.',
              'We do not use your data for anything else. If we ever want to (for example, to send offers), we will ask for your separate, clear consent first.',
            ]
          : ['We do not use your data for anything else. If we ever want to (for example, to send offers), we will ask for your separate, clear consent first, and you will be able to withdraw it at any time as easily as you gave it.']),
      ],
    },
    {
      id: 'share',
      heading: '4. Who we share it with',
      body: [
        'Only with service providers who process data for us, on our instructions, for the purposes above:',
        {
          list: [
            'Razorpay — payments and refunds.',
            'Shadowfax — delivery: your name, mobile number and delivery address, and the order contents and value.',
            'Supabase — our order database.',
            'Vercel — website hosting.',
            'Resend — sending order confirmation and status emails.',
            ...(WA ? ['Meta Platforms (WhatsApp Business Platform) — sending order updates on WhatsApp and, if you asked for one, the cart reminder: your mobile number and the message.'] : []),
            'Our email provider — our team’s inbox, where contact-form messages arrive.',
          ],
        },
        ...(PIXEL ? ['If you allow ad cookies, Meta Platforms (Facebook and Instagram) also receives the details listed for them in section 2. Meta uses them under its own privacy policy as well.'] : []),
        'We may also disclose data when the law requires it, for example to tax authorities or under a court or government order. We never sell or rent your personal data.',
        'Some providers may process data on servers outside India. We use only providers that protect data with security safeguards, and we do not transfer data to any country the Government of India restricts.',
      ],
    },
    {
      id: 'keep',
      heading: '5. How long we keep it',
      body: [
        {
          list: [
            'Paid and cash-on-delivery orders, and their invoices: 8 years from the end of the financial year, because GST and company law require us to keep these records. After that they are deleted.',
            'Orders that were never paid (payment failed or abandoned): deleted automatically after 90 days.',
            'Contact-form messages: until your request is resolved, and no longer than 12 months after that.',
            ...(WA ? ['Cart reminders: your WhatsApp number and cart are deleted automatically 30 days after you saved the cart.'] : []),
            ...(PIXEL ? ['Ad cookies: Meta’s cookies stay in your browser for up to 90 days, and are deleted when you tap “No thanks”. Your choice stays in your browser until you change it.'] : []),
            'Technical security records (see section 2): up to 2 days.',
          ],
        },
      ],
    },
    {
      id: 'security',
      heading: '6. How we protect it',
      body: [
        'Your data travels only over encrypted connections (HTTPS) and is stored in an access-controlled database that the public cannot read. Only our authorised team can see orders, after signing in, and every change they make to an order is recorded with the order. Payment details stay with Razorpay.',
        'If a personal data breach ever affects you, we will tell you without delay — what happened, what it means for you and what we are doing about it — and report it to the Data Protection Board of India as the DPDP Rules require.',
      ],
    },
    {
      id: 'rights',
      heading: '7. Your rights',
      body: [
        'Under the DPDP Act you have the right to:',
        {
          list: [
            'Get a summary of the personal data we hold about you and how we use it, and the names of those we have shared it with.',
            'Have inaccurate or incomplete data corrected, completed or updated.',
            'Have your data erased once it is no longer needed — except what the law requires us to keep (for example, invoices for 8 years).',
            'Withdraw any consent you have given (this does not affect what was done before).',
            'Nominate someone to exercise these rights for you if you die or become unable to.',
            'Have your grievance addressed by us, and then complain to the Data Protection Board of India if you are not satisfied.',
          ],
        },
        `To use any of these rights, email ${email} or use the contact form and choose “My personal data”. Write from the email address you ordered with, or include your order number, so we can confirm it is you. We will reply as soon as we can and resolve every request within 90 days at the latest.`,
        'If you are not satisfied with our answer, you can complain to the Data Protection Board of India after you have contacted us.',
        'Your duties under the DPDP Act: please give accurate details, do not use someone else’s identity, and do not file false or frivolous complaints.',
      ],
    },
    {
      id: 'children',
      heading: '8. Children',
      body: [
        'Our products and this website are meant for adults. You must be 18 or older to place an order. We do not knowingly collect personal data of children (under 18). If you believe a child has given us their details, contact us and we will delete them.',
      ],
    },
    {
      id: 'cookies',
      heading: '9. Cookies and tracking',
      body: [
        PIXEL
          ? 'If you tap “Allow”, we use Meta’s advertising cookies (_fbp and _fbc) as described in section 2. Until then, or if you tap “No thanks”, these cookies are not set and nothing is sent to Meta for ads. To change your choice, tap “Ad cookies” at the bottom of the page. We use no other advertising, analytics or tracking cookies.'
          : 'We do not use advertising, analytics or tracking cookies.',
        'Your browser keeps your checkout details for the open tab only (so you don’t lose them if you go back), and they disappear when you close the tab. When you sign in, a cookie that is needed for this keeps you signed in for up to 60 days, or until you sign out. Our team’s admin area uses a sign-in session.',
        ...(WA ? ['If you ask for a cart reminder, your browser also remembers that you did (with the last four digits of the number), so you can cancel it.'] : []),
      ],
    },
    {
      id: 'changes',
      heading: '10. Changes to this notice',
      body: [
        'If we change how we use personal data, we will update this page and the date at the top. If a change needs your consent, we will ask for it first.',
      ],
    },
  ],
}

const contactLine = `${email}${phone ? ` or ${phone}` : ''}, or the contact form at ${site.seo.siteUrl}${site.policies.contact}`
const area = GUJARAT_ONLY ? 'within Gujarat' : 'across India, to every pincode our courier serves'
const UPDATED = '11 December 2026'

export const shipping: LegalDoc = {
  path: site.policies.shipping,
  title: 'Shipping policy',
  description: `Where ${site.brand.name} delivers, what delivery costs, how long it takes and how to track your order.`,
  updated: '19 December 2026',
  intro: [
    `${site.brand.name} orders are packed by ${company.name} in Surat, Gujarat, and delivered by our courier partner, Shadowfax.`,
  ],
  sections: [
    {
      id: 'where',
      heading: '1. Where we deliver',
      body: [
        `We currently deliver ${area}. Enter your pincode on the product page or at checkout to see whether we deliver to you and what it costs.${GUJARAT_ONLY ? ' We will start delivering to the rest of India soon.' : ''}`,
      ],
    },
    {
      id: 'charges',
      heading: '2. Delivery charges',
      body: [
        `Delivery is free on every order you pay for online.${COD_ENABLED ? ` For cash on delivery, a flat charge of ${formatPaise(COD_FEE_PAISE, 'never')} per order (not per box) is added and shown at checkout before you place the order.` : ''} The total shown at checkout is what you pay — there are no hidden charges at the door.`,
      ],
    },
    {
      id: 'time',
      heading: '3. When your order ships and arrives',
      body: [
        {
          list: [
            'We pack and hand your order to the courier within 1–2 business days of payment (Monday to Saturday, except public holidays).',
            'Delivery usually takes 1–5 business days after dispatch, depending on where you are. Where the courier gives an estimated delivery date, we show it at checkout.',
            'Weather, strikes, festivals or other events outside our control can cause delays. If your order is late, contact us and we will chase the courier.',
          ],
        },
      ],
    },
    {
      id: 'track',
      heading: '4. Tracking your order',
      body: [
        `Once your parcel is handed to the courier, we email you the tracking number and link. You can also track it at any time at ${site.seo.siteUrl}${site.trackOrder.href}: sign in with the email you used at checkout to see all your orders, or use your order number with that email or mobile number.`,
      ],
    },
    {
      id: 'address',
      heading: '5. Delivery address',
      body: [
        'Please check your address, pincode and mobile number carefully at checkout: the courier calls this number to deliver. If you need to change the address, contact us before the order is dispatched — after dispatch we may not be able to change it.',
      ],
    },
    {
      id: 'receiving',
      heading: '6. Receiving your parcel',
      body: [
        'If the outer packaging looks damaged, opened or tampered with, you may refuse the parcel, or accept it, take photos and tell us within 48 hours of delivery. See our Refund & cancellation policy for what happens next.',
      ],
    },
    {
      id: 'failed',
      heading: '7. If delivery fails',
      body: [
        'The courier will try to deliver more than once. If the parcel comes back to us because the address was wrong or incomplete, nobody could be reached, or the parcel was refused without a valid reason, we will refund the price of the products once it comes back to us.',
      ],
    },
    {
      id: 'contact',
      heading: '8. Questions',
      body: [`Write to us at ${contactLine}. Please include your order number.`],
    },
  ],
}

export const refund: LegalDoc = {
  path: site.policies.refund,
  title: 'Refund & cancellation policy',
  description: `How to cancel a ${site.brand.name} order, when we replace or refund it, and how long refunds take.`,
  updated: UPDATED,
  intro: [
    `We want every ${site.brand.name} order to arrive in perfect condition. Because our product is a food supplement, we follow food-safety rules on returns — but if anything is wrong with your order, we will put it right.`,
  ],
  sections: [
    {
      id: 'cancel',
      heading: '1. Cancelling an order',
      body: [
        {
          list: [
            `Before dispatch: write to us at ${contactLine} with your order number and we will cancel it and refund the full amount.`,
            'After dispatch: the order can no longer be cancelled. If you refuse the parcel at the door without a valid reason, we will refund the price of the products once it comes back to us.',
          ],
        },
        'We may cancel an order ourselves — for example if the product is out of stock, the pincode cannot be served, or there was an obvious pricing error. If we do, we refund the full amount.',
      ],
    },
    {
      id: 'returns',
      heading: '2. Returns',
      body: [
        'For hygiene and food safety, we cannot take back opened or used sachets, or accept returns because you changed your mind.',
        `We will replace your order or refund it in full${COD_ENABLED ? ' (including any cash-on-delivery charge)' : ''} if:`,
        {
          list: [
            'the parcel or sachets arrived damaged, torn or leaking;',
            'the seal was broken or tampered with;',
            'you received the wrong product or fewer boxes than you ordered;',
            'the product is past its expiry date.',
          ],
        },
        'Tell us within 48 hours of delivery, with your order number and photos of the parcel, the shipping label and the product (including the batch number and expiry date). We may ask you to send the product back; if so, we arrange the pickup at no cost to you.',
      ],
    },
    {
      id: 'refunds',
      heading: '3. How refunds are paid',
      body: [
        {
          list: [
            'We start the refund within 2 business days of approving it.',
            'Online payments are refunded to the same card, UPI account, wallet or bank account you paid with, through Razorpay. The money usually reaches you within 5–7 business days, depending on your bank.',
            ...(COD_ENABLED ? ['Cash-on-delivery orders are refunded to a UPI ID or bank account that you give us, within 7 business days.'] : []),
            'We email you when the refund has been sent.',
          ],
        },
        'If money was taken from your account but you did not receive an order confirmation, contact us with the payment reference: we will either confirm your order or refund the full amount.',
      ],
    },
    {
      id: 'contact',
      heading: '4. Contact',
      body: [`Write to us at ${contactLine}. Please include your order number.`],
    },
  ],
}

export const terms: LegalDoc = {
  path: site.policies.terms,
  title: 'Terms of service',
  description: `The terms for buying ${site.brand.name} products and using ${site.seo.siteUrl.replace(/^https?:\/\//, '')}.`,
  updated: UPDATED,
  intro: [
    `This website is run by ${company.name}, ${company.address} (“${site.brand.name}”, “we”, “us”). By using it or placing an order, you agree to these terms, together with our Shipping policy, Refund & cancellation policy and Privacy notice.`,
  ],
  sections: [
    {
      id: 'eligibility',
      heading: '1. Who can order',
      body: ['You must be 18 or older, and give accurate name, contact and address details.'],
    },
    {
      id: 'product',
      heading: '2. About the product',
      body: [
        `${site.product.name} is a food supplement, not a medicine. It is not meant to diagnose, treat, cure or prevent any disease. Read the label before use and follow the serving directions. ${site.footer.allergen} If you are pregnant or breastfeeding, have a medical condition or take medicines, ask your doctor before using it.`,
        'Product photos are for illustration; the pack you receive may look slightly different. Results depend on the person, diet and exercise.',
      ],
    },
    {
      id: 'orders',
      heading: '3. Orders and prices',
      body: [
        {
          list: [
            'Prices are in Indian rupees (₹). The total shown at checkout — products, delivery and any discount — is what you pay.',
            `Your order is confirmed when ${COD_ENABLED ? 'your payment succeeds, or, for cash on delivery, when you place it' : 'your payment succeeds'}. We email you a confirmation and an invoice.`,
            'We may refuse or cancel an order if the product is out of stock, the address cannot be served, there was an obvious pricing error, or we suspect fraud or misuse. If we cancel a paid order, we refund the full amount.',
          ],
        },
      ],
    },
    {
      id: 'payment',
      heading: '4. Payment',
      body: [
        `Online payments are handled securely by Razorpay (cards, UPI, net banking and wallets). We never see or store your card or bank details.${COD_ENABLED ? ' Where cash on delivery is offered, please keep the exact amount ready.' : ''}`,
      ],
    },
    {
      id: 'coupons',
      heading: '5. Coupons and offers',
      body: [
        'One coupon per order. Coupons and offers have the conditions shown with them, have no cash value and cannot be exchanged. We may end an offer at any time; orders already placed keep their discount.',
      ],
    },
    {
      id: 'delivery',
      heading: '6. Delivery, cancellation and refunds',
      body: ['Delivery is covered by our Shipping policy, and cancellations, returns and refunds by our Refund & cancellation policy.'],
    },
    {
      id: 'site',
      heading: '7. Using this website',
      body: [
        `Do not misuse the website — for example by placing fake orders, trying to break into it, or copying its content. The ${site.brand.name} name, logo, text, photos and design belong to us and may not be used without our written permission.`,
      ],
    },
    {
      id: 'liability',
      heading: '8. Our responsibility',
      body: [
        'We take care to keep the website accurate and available, but we cannot promise it will always be error-free or uninterrupted. To the extent the law allows, our responsibility for any order is limited to the amount you paid for it. Nothing in these terms takes away your rights under the Consumer Protection Act, 2019.',
      ],
    },
    {
      id: 'grievance',
      heading: '9. Complaints and Grievance Officer',
      body: [
        `Grievance Officer: ${officer.name} (${officer.role}) — ${email}${phone ? `, ${phone}` : ''}, ${company.address}. We acknowledge every complaint within 48 hours and resolve it within one month, as the Consumer Protection (E-Commerce) Rules, 2020 require.`,
      ],
    },
    {
      id: 'law',
      heading: '10. Law and disputes',
      body: ['These terms are governed by the laws of India. Any dispute is subject to the courts at Surat, Gujarat, without affecting your right to approach a consumer commission.'],
    },
    {
      id: 'changes',
      heading: '11. Changes',
      body: ['We may update these terms. The version on this page when you place an order applies to that order.'],
    },
  ],
}
