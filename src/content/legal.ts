/**
 * Legal pages (rendered by src/pages/LegalPage.tsx). Plain language, short sections.
 *
 * Privacy notice: written for India's Digital Personal Data Protection Act, 2023 and the DPDP
 * Rules, 2025 (notice: Rule 3; security: Rule 6; breach: Rule 7; retention: Rule 8; contact: Rule 9;
 * rights and grievances: Rules 13–14), and the Consumer Protection (E-Commerce) Rules, 2020
 * (grievance officer). It describes what this site actually does: keep it in step with the code
 * (server/create-order.ts, server/shadowfax.ts, server/mail.ts, routes/contact.ts, the daily cron).
 * TODO (client): review with their advisor; add the grievance officer's phone once supplied.
 */
import { site } from './site.js'

export type LegalBlock = string | { list: string[] }
export type LegalSection = { id: string; heading: string; body: LegalBlock[] }
export type LegalDoc = { path: string; title: string; description: string; updated: string; intro: string[]; sections: LegalSection[] }

const company = site.company.marketedBy
const email = site.contact.email
const officer = site.contact.person
/** Shown only once a real number is set in site.ts. */
const phone = /^\[.*\]$/.test(site.contact.phone.trim()) ? null : site.contact.phone

export const privacy: LegalDoc = {
  path: site.policies.privacy,
  title: 'Privacy notice',
  description: `How ${site.brand.name} collects, uses, shares and protects your personal data, and your rights under India’s Digital Personal Data Protection Act, 2023.`,
  updated: '10 December 2026',
  intro: [
    `${company.name} (“${site.brand.name}”, “we”, “us”) runs this website and sells ${site.product.name}. This notice explains, in plain words, what personal data we collect when you use the website, why, who we share it with, how long we keep it, and how you can exercise your rights under the Digital Personal Data Protection Act, 2023 (“DPDP Act”) and the rules made under it.`,
    'We collect only what we need to sell and deliver your order and to answer your questions. We do not sell your data, we do not use advertising or tracking cookies, and we do not send marketing messages.',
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
            'Name, email address, mobile number and delivery address (house, area, landmark, city, state, pincode) — to create your order, deliver it, send your invoice and order updates, and contact you about the delivery.',
            'What you ordered, the amounts, any coupon you used, and the payment method and payment reference from our payment gateway — to take payment, issue your invoice, handle refunds and keep the accounts the law requires.',
            'Delivery status from our courier — to show you where your parcel is.',
          ],
        },
        'We never see or store your card, UPI or bank details: you enter them on Razorpay’s secure payment page, and Razorpay handles them under its own privacy policy.',
        'When you use the contact form: your name, email address, optional mobile number and order number, and your message — only to reply to you and help with your request.',
        'When you check delivery for a pincode: the pincode only, to show the delivery cost. It is not linked to you.',
        'To keep the website safe, our servers briefly record technical details such as your IP address to stop abuse (for example, too many attempts in a short time). These records are stored in a form that does not reveal the address and are deleted within two days.',
      ],
    },
    {
      id: 'basis',
      heading: '3. Why we are allowed to use it',
      body: [
        'You give us your details yourself so that we can sell and deliver your order or answer your message. Under the DPDP Act we may use them for that purpose (Section 7(a)), and to meet legal obligations such as keeping tax and accounting records (Section 7).',
        'We do not use your data for anything else. If we ever want to (for example, to send offers), we will ask for your separate, clear consent first, and you will be able to withdraw it at any time as easily as you gave it.',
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
            'Our email provider — our team’s inbox, where contact-form messages arrive.',
          ],
        },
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
        'We do not use advertising, analytics or tracking cookies. Your browser keeps your checkout details for the open tab only (so you don’t lose them if you go back), and they disappear when you close the tab. Our team’s admin area uses a sign-in session.',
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
