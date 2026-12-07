# VedikCare — Protein Powder (Chocolate) homepage

The client-approved homepage for **VedikCare Protein Powder – Chocolate Flavour**.
Vite + React 19 + TypeScript, Tailwind CSS v4, GSAP (ScrollTrigger) + Lenis, Zustand for the cart.
No 3D/WebGL: motion is GSAP, CSS transforms, SVG and one canvas (the How to Use frame sequence).

The source of truth for the design is [`design-source/approved-design/`](design-source/approved-design):
`DESIGN_SPEC.md` plus the three `.dc.html` prototypes (read them for layout, copy and timings; they are not
production code). Nothing in `design-source/` is bundled — the build fails if anything imports from it.

---

## 1. Setup

Requires Node 20+.

```bash
npm install
npm run dev       # http://localhost:5173 (the /api functions run inside the dev server too)
npm run build     # type-check + production build → dist/
npm run preview   # serve dist/ at http://localhost:4173
npm run lint      # oxlint
npm test          # unit tests (database tests run when local Supabase is up)
```

**API layout.** Handlers live in `routes/**` (file-based: `routes/order/[token]/invoice.ts` serves
`/api/order/:token/invoice`). Vercel's Hobby plan allows only 12 functions per deployment, so `api/router.ts` is the
single function: `vercel.json` rewrites `/api/*` to it and [server/router.ts](server/router.ts) dispatches. A new route
needs its file under `routes/` **and** a line in `server/router.ts` (a unit test fails if one is missing). Don't add
other files to `api/`.

### Local backend (orders, invoices, emails, admin) — no cloud accounts needed

Requires Docker Desktop (running).

```bash
cp .env.example .env              # then fill in the local values printed by the next command
npx supabase start                # Postgres + Auth + Storage + a local mailbox, in Docker
npm run seed:orders               # fictional test orders in every status (local + test mode only)
npm run admin:create -- you@example.com   # local admin login (also add the email to ADMIN_EMAILS)
npm run dev
```

| What | Where |
|---|---|
| Admin dashboard | http://localhost:5173/admin (sign in at `/admin/login`) |
| Local mailbox (every email the app sends) | http://127.0.0.1:54324 |
| Database UI (Supabase Studio) | http://127.0.0.1:54323 |

`npm run seed:orders` refuses to run when `PAYMENTS_MODE=live` or when `SUPABASE_URL` isn't a local address.
`npx supabase db reset` rebuilds the database from `supabase/migrations/`.

### Payments (Razorpay Standard Checkout, test mode)

Set `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` in `.env` (test keys, `rzp_test_…`). The browser never sees the secret:
the public key id is returned by the create call, so there is no `VITE_` copy to keep in sync.

1. `POST /api/orders/create` ([api/orders/create.ts](routes/orders/create.ts)): re-validates the checkout form, saves the
   order with amounts computed on the server, creates the Razorpay order (`receipt` = our order number).
2. The checkout page loads `checkout.js` on demand ([src/lib/razorpay.ts](src/lib/razorpay.ts)) and opens the modal.
   Closing it or a failed payment shows a message; “Pay” again reuses the same order.
3. `POST /api/orders/verify` ([api/orders/verify.ts](routes/orders/verify.ts)): checks
   `HMAC-SHA256(order_id|payment_id, secret)` (400 on mismatch, never marked paid), fetches the payment, then
   `mark_order_paid` → invoice PDF → emails.

4. `POST /api/razorpay/webhook` ([api/razorpay/webhook.ts](routes/razorpay/webhook.ts)): Razorpay → us, so a payment
   counts even if the customer closes the window before step 3. Signature = `HMAC-SHA256(raw body,
   RAZORPAY_WEBHOOK_SECRET)`; each `x-razorpay-event-id` runs once; same database rules as verify. Handles
   `payment.authorized|captured|failed`, `order.paid`, `refund.created|processed|failed`.
5. `/order/:token` ([src/pages/OrderStatusPage.tsx](src/pages/OrderStatusPage.tsx), data from
   [api/order/[token]](routes/order/[token]/index.ts)): checkout lands here after paying, and every email links here.
   Status timeline, summary, masked contact details; the invoice downloads via `/api/order/:token/invoice` (fresh
   signed URL each click).

Razorpay can't reach localhost, so locally the webhook is tested with self-signed events (any random
`RAZORPAY_WEBHOOK_SECRET` in `.env`). On Vercel: Dashboard → Webhooks → Add, URL `https://<domain>/api/razorpay/webhook`,
the events above, and the same secret in the Vercel env.

Test with card `4100 2800 0000 1007` (CVV `123`, expiry `12/26`) or UPI `test@razorpay` (`failure@razorpay` to try a failed payment).

---

## Admins

The dashboard at `/admin` is for staff only. Access needs **both** a Supabase Auth account **and** the email
on the `ADMIN_EMAILS` allowlist (comma-separated). Public sign-up is disabled.

### Adding admins on the live site
1. **Supabase dashboard → Authentication → URL Configuration:** set **Site URL** to `https://<your-domain>` and add
   `https://<your-domain>/admin/login` to **Redirect URLs** (once).
2. **Authentication → Users → Add user → Send invitation**, enter the person's email.
3. **Vercel → Project → Settings → Environment Variables:** add the email to `ADMIN_EMAILS`
   (e.g. `owner@vedikcare.in,packing@vedikcare.in`) and **redeploy**.
4. They open the invite email, land on `/admin/login`, choose a password, and they're in.

To remove an admin: delete them from `ADMIN_EMAILS` (redeploy) **and** delete the user in Supabase → Authentication.
Forgotten password: "Forgot password?" on `/admin/login` emails a reset link.

### Admin pages
| Page | What it does |
|---|---|
| `/admin` — Dashboard | Net revenue (hero), paid orders, average order, boxes, checkout conversion, customers, coupon discounts, refunds, abandoned — each vs the previous period; revenue by day (IST); fulfilment pipeline; payment methods; top states; coupons used; recent orders. 7 / 30 / 90 days. Data: `GET /api/admin/dashboard` (`server/admin-dashboard.ts`, maths unit-tested). |
| `/admin/orders` | The orders table + detail panel. **Track order** opens the customer's own order page (`/order/<token>`) in a new tab; **Copy link** copies it to share on WhatsApp/email. Old `/admin?order=…` links redirect here. |
| `/admin/coupons` | Create / edit / turn off / delete coupon codes (percent with optional cap, or flat ₹; minimum order, start/end, total uses, once per customer). A coupon already on an order is turned off instead of deleted. |
| `/admin/offers` | Offers and festive offers (Diwali, Holi, Raksha Bandhan, Navratri, Christmas, New Year themes) shown on the homepage, with a live preview; optional top banner. |

### Coupons & offers — how they work
- **The server decides every discount.** Checkout's *Apply* calls `POST /api/coupons/validate` (a preview, rate-limited);
  `POST /api/orders/create` checks the code again and stores `coupon_code` + `coupon_discount_paise` on the order
  (database constraint: total = subtotal − coupon + shipping). Maths: `src/shared/coupons.ts`.
- The coupon comes off the **product price only** (never shipping) and never takes the total under ₹1. It stacks with
  the 20% launch price.
- A use is counted when the order is **paid** (`mark_order_paid`), so abandoned checkouts don't use up a limited coupon.
- The invoice shows the coupon as a discount line and charges GST on the amount actually paid (see CA question 9a in
  `docs/client-blockers.md`). Emails, the order page, the admin panel and the CSV export show it too.
- Offers: `GET /api/offers` (public, cached 60 s) returns live offers — festive first, then by "order" — with the coupon
  code only while that coupon is usable. Homepage: `src/components/offers/` (section above Shop + top banner).
  Copying a code or pressing the card's button stores it for checkout, which applies it automatically.

### Customers tracking an order
`/track` — order number + the email or mobile used at checkout → their order page (`POST /api/order/lookup`,
rate-limited, same "not found" answer for any mismatch). Linked from the footer (HELP) and the order/policy page header.
Entry points: **Track order** in the homepage header, sticky header and mobile menu; the footer; the order-page header;
and "View your order" in every email. When marking an order shipped, the admin can paste the courier's **tracking link**
(optional, https only) — the customer then gets a "Track your parcel on <courier>" button on their order page and in
the shipped email.

---

## 2. Page and code map

**Homepage** — `/` (`HOME_PATH` in `src/lib/paths.ts`). `/home` and `/protein-powder` redirect here:

| # | Section | Code |
|---|---|---|
| 1 | Header (static, in the hero) + tear-and-pour hero + marquee band | `src/components/hero/` |
| 2 | The sachet advantage | `src/components/sections/SachetAdvantage.tsx` |
| 3 | What's inside | `src/components/sections/WhatsInside.tsx` |
| 4 | Nutrition | `src/components/sections/Nutrition.tsx` |
| 5 | Why VedikCare | `src/components/sections/WhyVedikCare.tsx` |
| 6 | How to use — "Make your shake" (the only pinned section) | `src/components/howto/` |
| 6a | Offers / festive offers (only when an offer is live) + top banner | `src/components/offers/` |
| 7 | Shop | `src/components/sections/Shop.tsx` + `src/store/cart.ts` |
| 8 | Footer — "Sachet Seal" (tear line, tear-off ticket sign-up, columns, trust, legal) | `src/components/sections/Footer.tsx` |

Shared UI: `src/components/ui/` (`SectionHeading`, `Swoosh`, `Button`/`ButtonLink`, `Icon`, `Logo`, `VegMark`).

---

## 3. Copy, price and assets

**All copy, facts and asset paths live in [`src/content/site.ts`](src/content/site.ts).** Components never hard-code copy.
The page title, meta description, Open Graph tags and Product JSON-LD are generated from it at build time
([`vite.config.ts`](vite.config.ts)).

**Pricing** (client-confirmed) is stored as integer paise in `site.ts`: `MRP_PAISE = 279900` (₹2,799),
`DISCOUNT_PERCENT = 20`, `PRICE_PAISE = 223920` (₹2,239.20), `SAVE_PAISE` (₹559.80). Format with `formatPaise()`;
never use floats for money.

Compliance: only facts from the pack/catalogue. The only blood-sugar statement is the client-requested note **"May help support healthy blood sugar levels."** (`why.bloodSugarNote`); don't add stronger wording.
No cures/treats/diabetes claims, no invented ratings or badges.

Assets (`public/assets/`):

| Path | Notes |
|---|---|
| `brand/logo-mark.webp`, `logo-wordmark.webp`, `logo-wordmark-cream.webp` | Header, footer |
| `brand/og-image.jpg` | Share image — TODO: replace with a 1200×630 image based on the new hero |
| `product/sachet-front.webp`, `sachet-torn-body.webp`, `sachet-flap.webp` | Real artwork, 620×908 (flap 620×74) |
| `hero/glass-milk.webp`, `glass-shake.webp` | 416×915, transparent cutouts, identical framing |
| `howto/frames/how_00…45.webp` + `frames.json` | How to Use frame sequence + liquid-surface metadata |
| `sales/*.webp` | Sales page photos, cropped from the product shoot and catalogue (`design-source/extracted/`), two widths each |
| `ingredients/*.webp` | **Low-res placeholders** — replace with hi-res files under the same names |

---

## 4. Design tokens and fonts

Tokens from `DESIGN_SPEC.md §1` are in the `@theme` block of [`src/styles/index.css`](src/styles/index.css)
(`cream`, `sand`, `card`, `brown`, `ink`, `body`, `muted`, `choc-accent`, `gold`, `gold-text`, `gold-light`,
`cocoa-dark`, `cocoa-deep`, `on-dark`, `on-dark-muted`, `veg`). Each becomes a utility (`bg-brown`, `text-gold-text`, …).
`gold` is decoration only; use `gold-text` for gold text on cream (AA).

Fonts are self-hosted woff2 latin subsets in `public/fonts/`: Playfair Display (roman + italic) and Montserrat.
The rupee sign lives in Montserrat's latin-ext set, so it ships as a separate 3.6 KB face (`montserrat-rupee.woff2`,
`unicode-range: U+20B9`) that only downloads where ₹ appears.

---

## 5. Motion system

Everything shared lives in [`src/animations/`](src/animations).

- **Reveal** — `useSectionReveal(ref)` adds `.is-in` to a section when ~18% of it is visible (plays once). CSS does the
  rest: `data-reveal="up|left|right|row"` (28px / ±36px fade, 0.9s `cubic-bezier(.19,1,.22,1)`, stagger via `--d`),
  `.mask-line` heading rise, `.swoosh` draw. `SectionHeading` wires the heading pattern.
- **`useMotion`** — `useGSAP` + `gsap.matchMedia`; reverts on unmount and re-runs on breakpoint / reduced-motion change.
- **How to Use** — `timeline.ts` is a pure function of scroll progress (ported from the prototype); `lib/frameSequence.ts`
  loads the 46 frames after first paint (idle) and draws them by index on one canvas; `HowToUse.tsx` pins the stage and
  scrubs a GSAP tween over 1800px (1100px on mobile), writing transforms/opacity directly — no React re-renders.
- **Scroll-linked depth** ([`useScrollMotion.ts`](src/animations/useScrollMotion.ts)) — `useParallax(ref)`: any
  `[data-parallax="N"]` travels +N → −N px while its section crosses the viewport (scrubbed; optional
  `data-parallax-rotate|scale|fade|from="top"`). Never on an element with `data-reveal` or a React-set transform — wrap it.
  `useDrawLines(ref)`: `[data-draw]` gold lines scale in as their row passes the centre. `useTilt(ref)`: `[data-tilt]`
  cards lean toward a fine pointer with a following light (touch keeps the CSS hover lift).
- **Where it's used** — hero copy rises and fades on the way out; the marquee speeds up (≤6×) and leans with scroll
  velocity; USP rows draw gold underlines and the sachet floats; the What's inside ring's dashes run with scroll;
  a glow drifts through Nutrition; benefit/ingredient cards tilt; icons pop (`[data-pop]`); the Shop fan floats and
  the price ticks on quantity change (`.tick-in`); a gold scroll-progress line runs along the top (`ScrollProgress`).
  Still one pinned section (How to Use) and no scroll-jacking.
- Tailwind v4 `translate-*` / `scale-*` / `rotate-*` set separate CSS properties that GSAP's `transform` doesn't
  override: don't put them on elements GSAP moves.
- Only `transform` and `opacity` are animated (exceptions: the How to Use canvas, SVG swoosh draws, and the hero
  "shake." gloss, which pauses off-screen).
- **Reduced motion**: no pins, no entrances, no auto-play; How to Use shows its finished state.

---

## 6. Cart (stub for the checkout phase)

`src/store/cart.ts` — Zustand, persisted to `localStorage` (`vedikcare-cart`, v2). Lines keep `unitPricePaise` and
`mrpPaise`, so Razorpay's `amount` (paise) is `selectTotalPaise(state)`. `add(qty)` merges into the line; Buy now calls `setCartQty(qty)` (the same single-product cart the drawer shows) and goes to `/checkout`.
Razorpay checkout is live in test mode (see “Payments” above); the cart page and sticky header cart icon are the next phase.

---

## 7. Open TODOs
- [ ] Sales page (parked, off the site): `src/pages/SalesPage.tsx`, `src/components/sales/`, `src/content/sales.ts`, `public/assets/sales/`. Too static; rework before routing it again.
- [ ] Confirm the **production domain** (`site.seo.siteUrl`).
- [ ] New **share image** (1200×630) based on the new hero.
- [ ] Hi-res **ingredient images** (same filenames).
- [ ] Client **email, phone/WhatsApp and social URLs** (`site.contact`, `site.socials` — placeholders shown until then).
- [ ] Connect the footer ticket sign-up to the list provider (`Footer.tsx`, UI only for now).
- [ ] Go live: see the checklist in [docs/client-blockers.md](docs/client-blockers.md).
- [ ] Checkout phase: cart page and the policy pages at `site.policies` (`/contact`, `/shipping-policy`,
      `/refund-policy`, `/privacy-policy`, `/terms`)
      (required by Razorpay before live activation).
