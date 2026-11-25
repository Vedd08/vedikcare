# Open items blocked on the client

Living list for the checkout & payments phase. The site stays in **Razorpay test mode** until every
"Before launch" item is resolved. Last updated: 25 Nov 2026.

## Questions for the client's CA (GST)

| # | Question | Why it matters | Current handling |
|---|---|---|---|
| 1 | **GSTIN, HSN code and GST rate** for VedikCare Protein Powder | Printed on every tax invoice; rate drives the CGST/SGST/IGST split | Invoices generate only in test mode with a "DRAFT — TEST" watermark; the server refuses `PAYMENTS_MODE=live` until set |
| 2 | **Invoice number prefix / format** (proposed `VC/26-27/0001`, sequential per financial year, max 16 characters) | Must be unique and consecutive per FY | Configurable (`INVOICE_PREFIX`); test invoices use a separate `TEST/…` series |
| 3 | **GST on a shipping fee** (once a fee exists): SAC code, rate, and whether it follows the product rate as a composite supply | Shipping is shown as a separate invoice line | No fee yet (shipping "To be confirmed", charged as ₹0) |
| 4 | **Credit-note process for refunds** on invoiced orders | A refund after invoicing needs a GST credit note | Refunds are recorded from Razorpay webhooks and shown in admin as "Refunded — credit note required"; no credit-note PDFs yet |
| 5 | **E-invoicing (IRN/QR)**: does the client's annual turnover require e-invoicing for B2B invoices issued to a GSTIN? | If yes, B2B invoices need an IRN from the GST portal (IRP) — extra scope and an API integration | Not implemented |
| 6 | **Place of supply when the buyer's GSTIN state differs from the delivery state** (e.g. a `27…` Maharashtra GSTIN delivering to Gujarat) | Decides CGST+SGST vs IGST on B2B invoices | Place of supply = **delivery state** (standard for goods). Please confirm |

## Business decisions

| # | Item | Current handling |
|---|---|---|
| 7 | **Shipping fee** (flat, free above a threshold, or courier-based) and courier partner | One config value `SHIPPING_PAISE` (unset = "To be confirmed"); adding a fee is a one-line change |
| 8 | **Courier serviceability** by pincode | Checkout only fills city/state from India Post and never says "Delivery available" (`COURIER_SERVICEABILITY = false`) |
| 9 | **Monthly hosting cost** — Vercel Pro ($20) + Supabase Pro ($25) at launch; Resend free to start | Developing against a local Supabase until approved |
| 10 | **Policy pages**: Privacy (must cover data collected under India's DPDP Act), Terms, Refund & cancellation, Shipping, Contact | Placeholder pages at `/privacy-policy`, `/terms`, `/refund-policy`, `/shipping-policy`, `/contact`; Razorpay requires them before live activation |

## Accounts & details to supply

| # | Item | Current handling |
|---|---|---|
| 11 | **Razorpay** test keys now; live keys + KYC activation before launch | Test keys go in `.env` (never in chat or git) |
| 12 | **Production domain** | Placeholder in `site.seo.siteUrl`; needed for canonical/OG URLs and the Resend sending domain |
| 13 | **Resend** account + DNS access to verify the sending domain | Emails go to a local log mailbox until then |
| 14 | **WhatsApp Business API** account | All WhatsApp copy hidden and messages stubbed while `WHATSAPP_ENABLED=false` |
| 15 | **Client email, phone/WhatsApp number, social profile URLs** | Placeholders in `site.contact` / `site.socials` |
| 16 | **Admin email addresses** for the dashboard | `ADMIN_EMAILS` allowlist |
| 17 | **New share image** (1200×630) based on the new hero | Old image in place with a TODO |
| 18 | **Hi-res ingredient photos** (same filenames) | Low-res placeholders |
