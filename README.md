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

---

## 2. Page and code map

| # | Section | Code |
|---|---|---|
| 1 | Opening scroll film (pinned, 229 frames, flows into the hero) | `src/components/landing/` |
| 2 | Header (static, in the hero) + tear-and-pour hero + marquee band | `src/components/hero/` |
| 3 | The sachet advantage | `src/components/sections/SachetAdvantage.tsx` |
| 4 | What's inside | `src/components/sections/WhatsInside.tsx` |
| 5 | Nutrition | `src/components/sections/Nutrition.tsx` |
| 6 | Why VedikCare | `src/components/sections/WhyVedikCare.tsx` |
| 7 | How to use — "Make your shake" (the only pinned section) | `src/components/howto/` |
| 8 | Shop | `src/components/sections/Shop.tsx` + `src/store/cart.ts` |
| 9 | Footer — "Sachet Seal" (tear line, tear-off ticket sign-up, columns, trust, legal) | `src/components/sections/Footer.tsx` |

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
| `brand/logo-mark.webp`, `logo-wordmark.webp`, `logo-wordmark-cream.webp` | Header, opening film, footer |
| `brand/og-image.jpg` | Share image — TODO: replace with a 1200×630 image based on the new hero |
| `product/sachet-front.webp`, `sachet-torn-body.webp`, `sachet-flap.webp` | Real artwork, 620×908 (flap 620×74) |
| `hero/glass-milk.webp`, `glass-shake.webp` | 416×915, transparent cutouts, identical framing |
| `howto/frames/how_00…45.webp` + `frames.json` | How to Use frame sequence + liquid-surface metadata |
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
- **Opening film** — `filmTimeline.ts` maps scroll progress to a frame (piecewise, as approved) and to the text-beat
  fades (the prototype's `renderVals()`); `OpeningFilm.tsx` pins the stage for 5 viewport heights (4 on mobile) and
  scrubs it. Frames live in `public/assets/landing/{desktop,mobile}/` (1280×720 cover / 800×720 fitted to the width);
  the set is picked once by breakpoint, loaded after first paint (every 8th frame first) and released on leaving `/`.
  How to Use's frames wait until the film's have loaded. The hero entrance and tear auto-play start when the hero
  scrolls into view.
- **`useMotion`** — `useGSAP` + `gsap.matchMedia`; reverts on unmount and re-runs on breakpoint / reduced-motion change.
- **How to Use** — `timeline.ts` is a pure function of scroll progress (ported from the prototype); `lib/frameSequence.ts`
  (shared with the film) loads the 46 frames after first paint (idle) and draws them by index on one canvas; `HowToUse.tsx` pins the stage and
  scrubs a GSAP tween over 1800px (1100px on mobile), writing transforms/opacity directly — no React re-renders.
- Only `transform` and `opacity` are animated (exceptions: the film and How to Use canvases, SVG swoosh draws, and the hero
  "shake." gloss, which pauses off-screen).
- **Reduced motion**: no pins, no entrances, no auto-play; the film is one still (the ring) with beats 1 and 3, and
  How to Use shows its finished state.

---

## 6. Cart (stub for the checkout phase)

`src/store/cart.ts` — Zustand, persisted to `localStorage` (`vedikcare-cart`, v2). Lines keep `unitPricePaise` and
`mrpPaise`, so Razorpay's `amount` (paise) is `selectTotalPaise(state)`. `add(qty)` merges into the line; Buy now calls `setCartQty(qty)` (the same single-product cart the drawer shows) and goes to `/checkout`.
The cart page, sticky header cart icon and Razorpay checkout are the next phase.

---

## 7. Open TODOs
- [ ] Confirm the **production domain** (`site.seo.siteUrl`).
- [ ] New **share image** (1200×630) based on the new hero.
- [ ] Hi-res **ingredient images** (same filenames).
- [ ] Client **email, phone/WhatsApp and social URLs** (`site.contact`, `site.socials` — placeholders shown until then).
- [ ] Connect the footer ticket sign-up to the list provider (`Footer.tsx`, UI only for now).
- [ ] Checkout phase: cart page, Razorpay, and the policy pages at `site.policies` (`/contact`, `/shipping-policy`,
      `/refund-policy`, `/privacy-policy`, `/terms`)
      (required by Razorpay before live activation).
