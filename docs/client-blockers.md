# Open items blocked on the client

Living list for the checkout & payments phase. The site stays in **Razorpay test mode** until every
"Before launch" item is resolved. Last updated: 7 Dec 2026.

## Go-live checklist

Built and tested in test mode: checkout → Razorpay → verify, the webhook, the order page, invoices and emails.
Switching to real payments needs, in order:

1. **From the client:** Razorpay KYC approved and **live API keys** (Dashboard → live mode → API Keys); the **GST details**
   (items 1–2 below); the **policy page texts** (item 13); the **production domain** (item 15).
2. **Vercel env:** `PAYMENTS_MODE=live`, `RAZORPAY_KEY_ID=rzp_live_…`, `RAZORPAY_KEY_SECRET`, `SELLER_GSTIN`, `HSN_CODE`,
   `GST_RATE`, `INVOICE_PREFIX`, `SITE_URL`. The server refuses live mode with a test key or missing GST details.
3. **Live webhook:** Razorpay (live mode) → Webhooks → Add `https://<domain>/api/razorpay/webhook` with the events listed
   in `.env.example`; put the secret in `RAZORPAY_WEBHOOK_SECRET`.
4. **Policy pages:** replace the placeholders at `/privacy-policy`, `/terms`, `/refund-policy`, `/shipping-policy`
   with the client's text (Razorpay checks these during activation). `/contact` is built; it needs item 18's details.
5. **Smoke test:** one real ₹ order on the live site, then refund it from the Razorpay dashboard and confirm the order shows
   "Refunded — credit note required" in `/admin`.

## Questions for the client's CA (GST)

| # | Question | Why it matters | Current handling |
|---|---|---|---|
| 1 | **GSTIN, HSN code and GST rate** for VedikCare Protein Powder | Printed on every tax invoice; rate drives the CGST/SGST/IGST split | 10 Dec 2026: the client has **no GSTIN yet**. Live with `GST_REGISTERED=false`: plain invoices (no GST), delivery within Gujarat only, because supplying goods to other states requires GST registration whatever the turnover (Section 24, CGST Act — CA to confirm). Once registered: set the four GST values, remove `GST_REGISTERED`, redeploy → tax invoices and all-India delivery |
| 2 | **Invoice number prefix / format** (proposed `VC/26-27/0001`, sequential per financial year, max 16 characters) | Must be unique and consecutive per FY | Configurable (`INVOICE_PREFIX`); test invoices use a separate `TEST/…` series |
| 3 | **GST on the shipping fee and the ₹100 COD charge**: SAC code, rate, and whether they follow the product rate as a composite supply. (The Shadowfax rate we charge includes Shadowfax's GST.) | Shipping is shown as a separate invoice line | The customer pays Shadowfax's live rate (GST treatment on the invoice follows the product rate until the CA confirms) |
| 4 | **Credit-note process for refunds** on invoiced orders | A refund after invoicing needs a GST credit note | Refunds are recorded from Razorpay webhooks and shown in admin as "Refunded — credit note required"; no credit-note PDFs yet |
| 5 | **E-invoicing (IRN/QR)**: does the client's annual turnover require e-invoicing for B2B invoices issued to a GSTIN? | If yes, B2B invoices need an IRN from the GST portal (IRP) — extra scope and an API integration | Not implemented |
| 6 | **Place of supply when the buyer's GSTIN state differs from the delivery state** (e.g. a `27…` Maharashtra GSTIN delivering to Gujarat) | Decides CGST+SGST vs IGST on B2B invoices | Place of supply = **delivery state** (standard for goods). Please confirm |
| 7 | **Rounding**: on a GST-inclusive price we keep CGST = SGST and let the taxable value absorb the odd paisa, so taxable + taxes always equals the amount paid (e.g. ₹2,239.20 @ 18% in Gujarat → taxable ₹1,897.62, CGST ₹170.79, SGST ₹170.79). Is that acceptable? | Every intra-state invoice | Implemented as described; unit-tested |
| 8 | Must invoices show **"Reverse charge: No"** and an **"Authorised Signatory"** line, with a signature image? | Required fields on a tax invoice | Not shown yet; the footer says "computer-generated invoice, no physical signature required". Can add both (signature image to be supplied) |
| 9 | Confirm the **seller's legal name and address exactly as on the GST registration** | Must match the GSTIN on every invoice | Invoices use "Vedik Nutra (OPC) Pvt. Ltd., FL-602, Swarnvilla-1, Opp. Swarsangini, Vesu, Surat, Chorasi, SMC, Gujarat 395007" (from the pack) |
| 9a | **Coupon discounts on the invoice**: a coupon is shown as a discount on the tax invoice and GST is charged on the amount actually paid (e.g. ₹2,239.20 − 20% coupon ₹447.84 = ₹1,791.36 → taxable ₹1,518.10 + CGST ₹136.63 + SGST ₹136.63). Is treating it as a discount at the time of supply (reducing the taxable value) correct? | Every order that uses a coupon or festive offer | Implemented as described; unit-tested |

## Business decisions

| # | Item | Current handling |
|---|---|---|
| 10 | **Shipping fee** | Decided 13 Dec 2026: **delivery is free on every order**; cash-on-delivery orders pay only the flat ₹100 COD charge (row 11a). The seller absorbs the courier cost. Shadowfax (the only courier since 10 Dec 2026) is still used to check each pincode — delivers there, delivery date, COD available — once the `SHADOWFAX_*` env values are set. `SHIPPING_PAISE` is gone. (Was: the courier rate for the pincode, decided 8 Dec 2026) |
| 11 | **Shadowfax setup**: API token (Shadowfax 360 → Resources → Authentication tokens; staging first, then production), warehouse address + pincode + 10-digit pickup phone, packed box weight and dimensions, tracking webhook (FWD Warehouse → `https://<domain>/api/courier/shadowfax`, Authorization = `SHADOWFAX_WEBHOOK_TOKEN`), wallet funded before going live | Code ready (`server/shadowfax.ts`, `server/courier-events.ts`): live rates at checkout; each paid order is booked automatically (AWB + warehouse pickup) and the webhook moves it Packed → Shipped → Delivered with customer emails. Box defaults 1.3 kg and 26×20×12 cm until confirmed: the real box decides the weight slab and the price. Shiprocket was removed on 10 Dec 2026. 15 Dec 2026: no rider came for test order VC-000018. Two fixes, both needed: the pickup address is now saved in Shadowfax 360 → Manage Address (Vesu, Surat), and orders are booked with pickup type `seller` (the default; with `warehouse` Shadowfax kept no pickup address — VC-000020). Confirmed: the next test order (AWB SF47256057128) shows the pickup address and is in Pending Pickup |
| 11a | **Cash on delivery** | Decided 9 Dec 2026, changed 13 Dec 2026: a flat ₹100 COD charge per order (not per box). Built and on by default since 13 Dec 2026 (`COD_ENABLED=false` switches it off). COD orders are confirmed at once (GST invoice + emails), booked with Shadowfax as COD with the amount to collect, and count as paid when delivered. Only offered where a courier collects cash. Limit: 3 COD orders per mobile number a day. Still open: a maximum COD order value, and an SMS OTP for COD (needs an SMS provider). Check the COD amount on the first COD order in Shadowfax 360 before handing it over |
| 12 | **Monthly hosting cost** — Vercel Pro ($20) + Supabase Pro ($25) at launch; Resend free to start | Developing against a local Supabase until approved |
| 13 | **Policy pages**: Privacy (must cover data collected under India's DPDP Act, including contact-form messages), Terms, Refund & cancellation, Shipping | Placeholder pages at `/privacy-policy`, `/terms`, `/refund-policy`, `/shipping-policy`; Razorpay requires them before live activation. `/contact` is built (details, message form, company info) |
| 13a | **Coupon rules**: may coupons stack with the 20% launch price, and is there a maximum discount the client never wants to exceed? | Coupons stack with the launch price; the admin sets each coupon's cap. Percent coupons are limited to 90% |

## Accounts & details to supply

| # | Item | Current handling |
|---|---|---|
| 14 | **Razorpay** test keys now; live keys + KYC activation before launch | Test keys go in `.env` (never in chat or git) |
| 15 | **Production domain** | Decided 9 Dec 2026: https://www.vedikcare.in (vedikcare.in redirects to it), set in `site.seo.siteUrl`. Still needed: Resend sending domain |
| 16 | **Resend** account + DNS access to verify the sending domain | Emails go to a local log mailbox until then |
| 17 | **WhatsApp Business Platform** (business.facebook.com): verified business, a phone number, a payment method, a System User token, and the five message templates approved | Built 15 Dec 2026: order confirmation + packed/shipped/delivered updates, and the cart's "Remind me" (one WhatsApp reminder, with consent). Off, and never mentioned on the site, until `WHATSAPP_ENABLED=true`. Steps and template texts: [whatsapp.md](whatsapp.md) |
| 18 | **Phone/WhatsApp number, social profile URLs** | Placeholders in `site.contact.phone` / `site.socials`. Emails supplied 8 Dec 2026: contact@vedikcare.in (main, also on invoices) and info.vedikcare@gmail.com; contact person Sakshi Singla, Founder |
| 18a | **Inbox for contact-form messages** | `CONTACT_EMAILS` (falls back to `ADMIN_ALERT_EMAILS`); with neither set the form says it is unavailable rather than dropping messages |
| 18b | **Support hours** for `/contact` | None shown. (The founder story for `/about` was supplied on 8 Dec 2026 and is live.) |
| 18c | **Founder story — diabetes wording**: the story mentions diabetes awareness and "people managing diabetes" as the founder's motivation. FSSAI rules bar implying a food helps manage a disease. Is the client comfortable with this wording? | Published as supplied; it never says the product helps with diabetes |
| 19 | **Admin email addresses** for the dashboard | `ADMIN_EMAILS` allowlist |
| 20 | **New share image** (1200×630) based on the new hero | Old image in place with a TODO |
| 21 | **Hi-res ingredient photos** (same filenames) | Low-res placeholders |

## Content to confirm against the printed pack

| # | Item | Current handling |
|---|---|---|
| 22 | **Serving directions** — TODO: confirm against the printed pack | Emails use the pack's "Direction for use" verbatim (`DIRECTIONS_FOR_USE` in `site.ts`), read from the sachet-back artwork: "Pour 1 Sachet (Approx. 36 GM) into 200 ml water or warm milk." / "Shake well or use a blender to mix and enjoy your thick & creamy shake." |
| 23 | **Homepage "How to use" wording differs from the pack** | The approved homepage says "200 ml water or milk"; the pack says "200 ml water or **warm** milk". Homepage left as approved — should it match the pack? |
