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
npm run dev       # http://localhost:5173
npm run build     # type-check + production build → dist/
npm run preview   # serve dist/ at http://localhost:4173
npm run lint      # oxlint
```

---

## 2. Page and code map

| # | Section | Code |
|---|---|---|
| 1 | Intro loader (botanical swirl, once per session) | `src/components/intro/` |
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
| `brand/logo-mark.webp`, `logo-wordmark.webp`, `logo-wordmark-cream.webp` | Header, intro, footer |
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
- **Intro bus** — `intro.ts` decides once whether the intro plays (not with reduced motion, not on deep links, once per
  session) and emits `reveal` (hero entrance starts) and `done` (scroll unlocks, hero auto-play may start).
  When the intro doesn't play, both are already resolved.
- **`useMotion`** — `useGSAP` + `gsap.matchMedia`; reverts on unmount and re-runs on breakpoint / reduced-motion change.
- **How to Use** — `timeline.ts` is a pure function of scroll progress (ported from the prototype); `frameSequence.ts`
  loads the 46 frames after first paint (idle) and draws them by index on one canvas; `HowToUse.tsx` pins the stage and
  scrubs a GSAP tween over 1800px (1100px on mobile), writing transforms/opacity directly — no React re-renders.
- Only `transform` and `opacity` are animated (exceptions: the once-off intro iris mask, SVG swoosh draws, and the hero
  "shake." gloss, which pauses off-screen).
- **Reduced motion**: no intro, no entrances, no pin, no auto-play; How to Use shows its finished state.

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
