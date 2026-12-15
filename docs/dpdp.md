# DPDP Act 2023: what the site does and what the business must do

This is an internal checklist, not legal advice. Have a lawyer or CA review the privacy notice before relying on it.

## Dates

| From | What applies |
|---|---|
| 13 Nov 2025 | Data Protection Board set up; definitions in force |
| 13 Nov 2026 | Rule 4 (consent managers) |
| **13 May 2027** | Everything else: notice, security, breach reporting, retention, children, data-principal rights, grievance redress |

## What the code already does

- **Privacy notice.** At `/privacy-policy`, written in [src/content/legal.ts](../src/content/legal.ts). It says what we collect, why, who receives it, how long we keep it, the customer's rights, and who the Grievance Officer is.
- **Notice where data is collected.** Both checkout and the contact form link to the notice. At checkout the customer also confirms they are 18 or older.
- **Collect only what is needed.** We take name, mobile, email and delivery address. There are no accounts, no tracking or advertising cookies, no analytics, and no payment-card data (Razorpay handles all card details).
- **Lawful basis.** Order data is used for the purpose the customer gave it for, which is a "legitimate use" under Section 7(a). This includes order updates on WhatsApp.
- **Consent (marketing).** The WhatsApp cart reminder is the only marketing message we send ([whatsapp.md](whatsapp.md)). It needs consent under Section 6:
  - The shopper types their number in the cart and taps **Remind me**, next to the consent words.
  - We store the words and the time with the number (`cart_leads`).
  - **Don't remind me** withdraws consent and deletes the number. Stopping marketing messages in WhatsApp also stops the reminders.
  - It is one message per cart, never sent to the checkout mobile without that tap.
- **Retention.**
  - Paid orders and their invoices are kept 8 years, as GST and the Companies Act require.
  - Orders that were never paid are deleted automatically after 90 days. The daily cron does this (`purgeUnpaidOrders` in [routes/cron/maintenance.ts](../routes/cron/maintenance.ts)).
  - Rate-limit rows are hashed and deleted after 24 hours.
  - Cart-reminder numbers are deleted 30 days after the cart was saved (`purgeOldLeads`, same daily cron).
- **Security.**
  - The database has row-level security on every table and no public access.
  - The admin pages are behind a login.
  - Everything is served over HTTPS.
  - Secrets are kept only in Vercel environment variables.
- **Rights requests.** The contact form has a "My personal data" topic.

## Processors (anyone who handles customer data for us)

| Processor | What it receives | Why |
|---|---|---|
| Razorpay | name, email, phone, amount | payment |
| Shadowfax | name, phone, address | delivery |
| Supabase | all order data | database |
| Vercel | requests, IP addresses (in transit) | hosting |
| Resend | email address, order details | order emails |
| GoDaddy (business mailbox) | contact-form messages | replying to customers |
| Meta (WhatsApp Business Platform) | mobile number, message text (order no., name, amount) | order updates and cart reminders on WhatsApp, once `WHATSAPP_ENABLED=true` |

When adding a new service that sees customer data, add it here and to the notice.

## What the business must do

1. **Grievance Officer.** The notice names Sakshi Singla (Founder) and contact@vedikcare.in. Confirm this, and give a phone number to replace `[PHONE / WHATSAPP]` in `src/shared/site.ts`.
2. **Answer rights requests within 90 days.** These are requests to see, correct or delete data, sent by email or the contact form. Before acting, check the requester is the customer: the email must match the order, or they must give the order number.
   - **Deleting a paid order.** Clear the personal details (name, phone, email, address) but keep the invoice row. The tax law retention overrides the request.
3. **Mailbox.** Delete contact-form emails older than 12 months; the notice promises this.
4. **Personal data breach.** This means a leaked key, unauthorised access, or a lost laptop with exports. Take these steps:
   - Rotate the affected keys straight away: Supabase service key, Razorpay, Shadowfax, Resend, `ADMIN_*`, `CRON_SECRET`.
   - Tell each affected customer without delay. Say what happened, what data was involved, what we are doing, and what they can do.
   - Report to the Data Protection Board (dpb.gov.in) without delay, with a full report **within 72 hours**.
   - Keep a written record of the incident.
5. **Before 13 May 2027.** Rule 6 asks for access logs to be kept for 1 year. Vercel Hobby keeps logs only briefly, so either move to a plan with longer log retention or export the logs. Review the notice again before that date.
6. **Children.** We do not knowingly sell to anyone under 18, and the checkout confirmation covers this. Do not run campaigns aimed at children.
