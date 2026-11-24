# VedikCare Homepage — Approved Design Spec (client-approved 24 Nov 2026)

This folder is the **source of truth** for the homepage. Build the production site to match it.

## Reference files in this folder
| File | What it is |
|---|---|
| `Homepage_Full.dc.html` | The whole approved homepage: intro → hero → all sections → footer, with all scroll logic |
| `HeroA_TearAndPour.dc.html` | The hero section on its own (tear-and-pour interaction) |
| `Intro_BotanicalSwirl_v2.dc.html` | The intro loader on its own |

These are **design prototypes in a custom format** (`<x-dc>` markup, `{{holes}}` filled from a `renderVals()` method, `<sc-for>` loops, `<sc-if>` conditionals, a `class Component extends DCLogic` with React-like state). They are NOT production code. Read them for exact layout, copy, colours, sizes, timings and easing — then re-implement as clean React + TypeScript components. All asset paths inside them already point to `/assets/...` in `public/`.

---

## 1. Design tokens
**Colours**
| Token | Hex | Use |
|---|---|---|
| cream | `#F3EADC` | page background |
| sand | `#EFE3D2` | alternate section background |
| card | `#FFFBF6` | cards, pills |
| brown | `#4A2416` | primary buttons, dark band |
| ink | `#3B1D10` | headings |
| body | `#5A3B26` | body text |
| muted | `#6E4B30` | small labels |
| choc-accent | `#6B3218` | italic second line of headings |
| gold | `#C9962B` | decoration ONLY (swooshes, rings, rules) — fails AA as text on cream |
| gold-text | `#7A5812` | eyebrows / gold text on cream (AA) |
| gold-light | `#E9C46A` | gold text on dark backgrounds |
| cocoa-dark | `#3A1B0E` / `#2B140B` | Nutrition section + footer |
| on-dark | `#F3E3C8` / `#D8BF98` | text on dark |
| veg-green | `#2F6B2E` | vegetarian symbol only |
| card border | `rgba(201,150,43,.28)` | 1px on cards |

**Type** (replace the old Fraunces/Manrope — self-host woff2 subsets)
- Display: **Playfair Display** 700 / 800, italic 600 / 700
- UI + body: **Montserrat** 400–800
- Eyebrow: Montserrat 700, 13px, uppercase, letter-spacing .22em, `gold-text`
- H2: Playfair 800, `clamp(38px, 4vw, 60px)`, line-height 1.06; second line italic in `choc-accent`
- H1 (hero): Playfair 800, `clamp(48px, 5.4vw, 80px)`, line-height 1.02

**Signature elements (use everywhere for consistency)**
- Gold swoosh under every heading: SVG `viewBox="0 0 230 26"`, path `M2 18 C 60 4, 150 2, 228 14`, stroke `#C9962B` 3.5px round caps; draws in (stroke-dashoffset 260→0, 1.3s, delay .35s).
- Buttons: pill radius 999px. Primary = brown fill, cream text, 700 16px, padding 17px 30px. Secondary = 2px brown outline.
- Cards: `card` fill, radius 22–26px, 1px gold border, hover lift −6px + soft shadow.
- Bottom brand band: brown with a gold curved top line (from the catalogue) — used as the marquee under the hero.
- Light grain overlay (SVG feTurbulence, opacity .07) + slow diagonal "window light" shadows on cream areas.

---

## 2. Page order
1. **Intro loader** (Intro_BotanicalSwirl_v2)
2. **Hero** (HeroA_TearAndPour) + brown marquee band
3. **The sachet advantage** — sticky sachet left, 5 USP rows right
4. **What's inside** — sachet centre, 4 ingredient cards each side, 4 tag pills
5. **Nutrition** — dark cocoa section, 4 count-up stats + pack nutrition table
6. **Why VedikCare** — 4 benefit cards + "Who can use it" strip
7. **How to use — "Make your shake"** — pinned, scroll-scrubbed real video frames (signature moment)
8. **Shop** — 3 sachets fan out, product info, qty stepper, Add to cart / Buy now
9. **Footer** — cocoa, marketed-by / manufactured-by + FSSAI, allergen + caution, giant wordmark

Exact copy for every section is in `Homepage_Full.dc.html`. Do not invent claims.

---

## 3. Motion system (ONE language for the whole page)
- Section reveal when ~18% visible: text/elements fade up 28px, 0.9s, `cubic-bezier(.19,1,.22,1)` (≈ GSAP `expo.out`), 80–100ms stagger. Plays once.
- Headings: masked line-rise (`translateY(110%) → 0`, 1s expo.out, +100ms per line) + swoosh draw.
- Ingredient cards slide in from their own side (±36px). Benefit cards rise. Never bounce.
- One subtle special moment per section: sachet tilts as each USP passes the viewport centre (rotate −8° + 4°×index) · stats count up (24, 138) · nutrition rows cascade (50ms apart) · sachets fan out in Shop (±58% x, ±14°) · footer wordmark rises.
- Only ONE pinned section: How to use. No scroll-jacking elsewhere.
- `prefers-reduced-motion`: no intro (go straight to hero), everything static, How to use shows the finished state.

### 3a. Intro timeline (ms from start)
| t | Event |
|---|---|
| 0 | Cream radial background + pulsing gold glow. 8 ingredient chips placed off-screen on an ellipse (r 560–650px, y ×0.62), rotated −160° |
| 120 | Swirl: chips fly to centre (translate→0, rotate→0, scale→.12, 1.6s `cubic-bezier(.6,0,.3,1)`, stagger 60ms), blurred "ghost" copies lag 120ms as trails; whole group rotates 240° over 1.9s; a spinning cocoa conic-gradient vortex grows in the centre |
| 380 / 740 / 1100 / 1460 | Word flashes (360ms each, letters stagger 22ms): Pea protein · PLANT POWER / Moringa · GREEN GOODNESS / Monk fruit · NATURAL SWEETNESS / Probiotics · 1 BILLION CFU |
| 1950 | Vortex bursts into a chocolate splash ring + gold ring + 16 cocoa/gold drops; logo mark pops (.8s back-out) with a gold sheen sweep; wordmark, "Natural Wellness & Diet Support", "24g protein. Zero added sugar." fade up |
| 3300–3360 | Hero is revealed through a circular iris from the logo centre (clip-path circle 0→150%, 1.05s); the logo mark flies to its exact header position and scales to header size (1s) |
| 4450 | Intro removed |
Also: thin gold progress bar along the bottom (3.2s), "Skip intro" button top-right. Run once per session (sessionStorage). The intro must overlay the real page, which loads underneath (it never delays content).

### 3b. Hero interaction (see HeroA file for exact numbers)
- Load: eyebrow letter-spacing settles, headline lines rise (delays .15/.3/.45s), "shake." has a moving chocolate gloss gradient, swoosh draws (1s delay), stats count up.
- Stage: ingredient orbit (thin gold ellipse, 90s rotation, chips counter-rotate), glass of milk (`glass-milk.webp`) with `glass-shake.webp` stacked on top for the fill, sachet = `sachet-torn-body.webp` + `sachet-flap.webp` layered, gold sticker "EK SACHET • POORA SWAAD •" rotating.
- Idle: sachet bobs; tilts ±4° with cursor; pulsing gold notch + "Drag to tear" pill.
- Tear: drag along the seal (progress = |dx| / 55% of sachet width; release ≥ 50% completes, else springs back) or click/Enter. Phases: tear (flap flies off) → 750ms pour (sachet `translate(26%,-86%) rotate(105deg) scale(.85)`, powder particles) → 1900ms fill (shake image clip-path reveals bottom→top over 2.6s; ingredient orbit is pulled into the glass) → 4600ms reward (sachet returns beside glass, 3 stat pills pop, primary CTA glows, "Pour again ↻").
- Step words Tear. / Pour. / Crave. appear per phase (italic Playfair, gold).
- Auto-play after 6.5s with no interaction — start this timer only AFTER the intro finishes.
- Sound (optional, add later): tear / pour / glug / pop at volume 0.3, unlocked on first pointer-down, mute toggle remembered in localStorage.

### 3c. How to use — "Make your shake" (signature scroll scene)
- Section = 100vh sticky stage + ~1800px of scroll distance. Use GSAP ScrollTrigger `scrub` to drive one progress value p (0→1).
- Steps: p < .33 Pour · < .66 Shake · else Enjoy. Left: gold rail fills with p, 3 nodes, big outlined numeral + title + text crossfade per step.
- Centre: the glass is the real video as a 46-frame WebP sequence (`/assets/howto/frames/`, metadata in `frames.json`). Frame index: Pour = 0→6 (from p≈.20 to .33), Shake = 6→29, Enjoy = 29→45. Preload all frames; swap by index (stacked imgs or a canvas).
- Sachet (code, real artwork): Pour = swings in and tips to 110° with its opening above the glass mouth; Shake = holds pouring with a tiny ±2° shake; Enjoy = settles upright beside the glass.
- Powder: code particles from the sachet opening down to the moving liquid surface (`liquidSurfaceY_fractionOfFrame` in frames.json), only while frames 1–28 show.
- Enjoy: glass scales to 1.06 with a warm gold glow; pills 24g PROTEIN / 0g ADDED SUGAR / 138 KCAL pop in; the 3 "When to use" cards slide in.
- Background: giant outlined italic "Pour · Shake · Enjoy ·" strip translates −38% across p; section background lerps `rgb(241,230,214)` → `rgb(232,213,188)`.
- Scrolling up rewinds everything.

---

## 4. Assets (`public/assets/`)
| Path | Notes |
|---|---|
| `brand/logo-full.png` | Client's logo, transparent, 1290×1219 (stacked mark + wordmark) |
| `brand/logo-mark.webp` | VC mark only, 326×220 |
| `brand/logo-wordmark.webp` | "VedikCare" wordmark, 559×110 |
| `brand/logo-wordmark-cream.webp` | Cream single-colour wordmark for dark backgrounds |
| `product/sachet-front.webp` | Real front artwork cutout with serrated seals, 620×908 |
| `product/sachet-torn-body.webp` | Same, opened (torn below top seal) — full 620×908 canvas, top transparent |
| `product/sachet-flap.webp` | The torn-off top strip, 620×74 — overlays the body at top:0 |
| `hero/glass-milk.webp`, `hero/glass-shake.webp` | Glass before/after, 416×915, feathered alpha, identical framing |
| `howto/frames/how_00…45.webp` + `frames.json` | Scroll-scrub sequence (~780 KB total) |
| `ingredients/*.webp` | **Low-res placeholders** (crops from the catalogue). Replace with hi-res images later — same filenames |

Older assets from the previous build are in `design-source/final/` (box, lifestyle shots, sachet-back). Not used by the approved homepage.

## 5. Content rules / TODO
- Only facts from the pack/catalogue. Keep "Helps maintain healthy blood sugar levels" word-for-word. No cures/treats/diabetes claims, no invented ratings or badges.
- Price ₹2,499 for 28 × 36 g is from the box mockup → `PRICE` constant with `// TODO: confirm with client`.
- "Add to cart" / "Buy now": wire to a cart store stub only. Cart page + Razorpay checkout is the NEXT phase.
- "Serving suggestion" caption must stay under every glass image.
