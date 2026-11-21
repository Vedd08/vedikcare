# VedikCare — Protein Powder (Chocolate) homepage

An animated 2D marketing homepage for **VedikCare Protein Powder – Chocolate Flavour**.
Built with Vite, React 19, TypeScript, Tailwind CSS v4, GSAP (ScrollTrigger + SplitText) and Lenis smooth scrolling.
It uses no 3D or WebGL. All motion is GSAP, SVG and CSS transforms.

---

## 1. Setup

Requires Node 20+ (tested on Node 22).

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check + production build → dist/
npm run preview   # serve dist/ at http://localhost:4173
npm run lint      # oxlint
```

---

## 2. Drop in the product images

Put files in **`public/assets/`** using **exactly** these names. Until a file exists, the site shows a labelled
placeholder at the right aspect ratio. Once you add the file it appears automatically, with no code changes.

| File | What | Format / size | Aspect |
|---|---|---|---|
| `logo.png` | VedikCare logo (header, preloader) | PNG, transparent, ~600 px wide | any (shown 40 px tall) |
| `sachet-front.webp` | Front of the 36 g sachet (hero, One Sachet, Shop fan) | WebP, **transparent**, ~1100 × 1600 | **11:16** |
| `sachet-back.webp` | Back of the sachet (reserved, not used yet) | WebP, transparent | 11:16 |
| `box.webp` | Box of 28 sachets (Shop) | WebP, **transparent**, ~1600 × 1200 | **4:3** |
| `lifestyle-1.webp` | After workout photo | WebP, ~1200 × 1500 | **4:5** |
| `lifestyle-2.webp` | Morning photo | WebP, ~1200 × 1500 | **4:5** |
| `lifestyle-3.webp` | Healthy snack photo | WebP, ~1200 × 1500 | **4:5** |
| `og-image.jpg` | Social share image (WhatsApp, Facebook, X) | JPG, **1200 × 630** | 1.91:1 |

Tips:
- Export the sachet and box **with transparent backgrounds**. The page puts its own shadows and gold rings behind them.
- To convert PNG → WebP: `npx @squoosh/cli --webp '{"quality":82}' file.png`, or `cwebp -q 82 file.png -o file.webp`.
- To use **AVIF** instead, export to AVIF and change the paths in `assets` inside `src/content/site.ts`.
  Each image uses one format only, because a `<picture>` element can't fall back from a missing file.
- If an image has a different aspect ratio, update its `ratio` in `src/content/site.ts` so the layout reserves the right space.
- The hero sachet is preloaded (`<link rel="preload">` is injected by `vite.config.ts`). Everything below the fold is lazy-loaded.
- Certification badges (ISO, GMP etc.) are intentionally **not** shown. Add them only once the badge files are supplied.

---

## 3. Change the copy, price and links

**All text lives in [`src/content/site.ts`](src/content/site.ts).** Components never hard-code copy.

| What | Where in `site.ts` |
|---|---|
| Price | `PRICE` (`// TODO: confirm with client`; the box shows MRP ₹2,499 for 28 sachets) |
| Checkout link for the Buy button | `CHECKOUT_URL` (`// TODO`) |
| Production domain (canonical, OG, JSON-LD) | `site.seo.siteUrl` (`// TODO`) |
| Social links | `site.footer.socials` (`// TODO`, currently `#`) |
| Nav links, hero lines, marquee, USPs, ingredients, nutrition rows, steps, footer text | the matching key under `site` |

The page title, meta description, Open Graph tags and **Product JSON-LD** are generated from `site.ts` at build time
by a small plugin in [`vite.config.ts`](vite.config.ts), so they always match the page copy.

### Compliance rules (food / health)
- Use only the client-supplied facts. Don't add testimonials, ratings, certifications, doctor endorsements, discounts or new health claims.
- Keep **"Helps maintain healthy blood sugar levels"** worded exactly like that. Never say "cures", "treats" or "controls diabetes".
- The short supporting lines (USP descriptions, ingredient one-liners, tile and card text) are descriptive,
  not health claims. Please have the client review them before launch.

---

## 4. Change colours and fonts

Tailwind v4 keeps its configuration in CSS. The **design tokens** are in the `@theme` block of
[`src/styles/index.css`](src/styles/index.css):

```css
--color-cocoa:      #4a2416;  /* chocolate brown, primary dark */
--color-cocoa-deep: #2b140b;  /* deep cocoa */
--color-cocoa-soft: #6e4b3b;  /* muted body text on light backgrounds (AA) */
--color-gold:       #c9962b;  /* decoration only: rings, rules, badge */
--color-gold-ink:   #7a5812;  /* gold for small text on cream/sand (AA) */
--color-leaf:       #2f6b2e;
--color-cream:      #f6eee4;  /* page background */
--color-warm:       #fffbf6;
--color-sand:       #e9dccb;
```

Each token automatically becomes a utility class (`bg-cocoa`, `text-gold-ink`, `border-sand` and so on).
Keep `--color-gold` for decoration. For small text on light backgrounds, use `gold-ink` so it passes AA contrast.

**Fonts** are self-hosted in `public/fonts/` (Fraunces with optical sizing, Fraunces Italic, Manrope) and preloaded in
`index.html`. To swap a font, replace the `.woff2`, update the `@font-face` rules and `--font-display` / `--font-sans`.

---

## 5. Motion system

Everything shared lives in [`src/animations/`](src/animations):

| File | Purpose |
|---|---|
| `gsap.ts` | Plugin registration, shared `EASE` (`expo.out`, `power3.inOut`, …), `DUR`, media `CONDITIONS`, stroke-draw helpers (`hideStrokes`, `DRAW`) |
| `useMotion.ts` | Base hook: `useGSAP` + `gsap.matchMedia`. Reverts everything on unmount and re-runs on breakpoint or reduced-motion change. Below-the-fold setup is deferred one task per section to keep start-up fast |
| `hooks.ts` | `useReveal`, `useParallax`, `useSplitReveal`, `useCountUp`, `useMagnetic`, `useMediaQuery`, `useReducedMotion` |
| `SmoothScroll.tsx`, `lenis.ts` | Lenis ↔ ScrollTrigger bridge, `scrollToHash()` for anchor links |
| `intro.ts` | Lets the hero intro start as the preloader curtain lifts |

Rules followed throughout:
- Only `transform` and `opacity` are animated. The exception is SVG line drawing, which tweens the `stroke-dashoffset` attribute on small SVGs.
- **Reduced motion** (`prefers-reduced-motion: reduce`): no preloader, no Lenis, no pinning, parallax or marquee movement. All content is shown statically.
- **Mobile (< 1024 px)**: no custom cursor, no mouse tilt, no pinned sections. "What's Inside" becomes a native swipe carousel and the preloader is shorter.

### Section map
`src/components/sections/`: `Preloader` → `Header` → `Hero` → `Marquee` → `OneSachet` (+ box benefits) →
`WhatsInside` → `Nutrition` → `WhoItsFor` → `HowToUse` → `WhenToUse` → `Shop` → `Footer`

Shared pieces live in `src/components/ui/` (AssetImage, Logo, MagneticButton, CircularText, Cursor, Grain, Eyebrow) and
`src/components/svg/` (icons, ingredient line art, how-to illustrations, decorative rings and leaves).

---

## 6. Open TODOs for the client
- [ ] Confirm the **price** (`PRICE` in `site.ts`).
- [ ] Provide the **checkout URL** (`CHECKOUT_URL`) and replace the Buy button's `onBuy` stub in `Shop.tsx`.
- [ ] Confirm the **production domain** (`site.seo.siteUrl`).
- [ ] Supply **images** (section 2) and **social links**.
- [ ] Review the supporting copy lines (section 3).

## 7. Quality checks (run locally on the production build, placeholder images)
- Lighthouse mobile: Performance 93 · Accessibility 100 · Best Practices 100 · SEO 100
- Checked at 1440 px, 768 px and 390 px with no horizontal overflow.
- Behaviour checks: header hide/show, marquee reverses with scroll direction, nav smooth-scroll, count-ups, quantity
  stepper, mobile menu focus + Escape, carousel drawing, and reduced-motion static mode.

Re-run Lighthouse once the real images are in, since large unoptimised images are the most common cause of a lower score.
