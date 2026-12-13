/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  VedikCare — all homepage copy, facts and asset paths live here.
 *  Source of truth: design-source/approved-design/ (client-approved 24 Nov 2026).
 *  Components read from this file and never hard-code copy.
 *
 *  COMPLIANCE: only facts from the pack / catalogue. No cures, treatments or
 *  diabetes claims, no invented ratings or badges.
 *  The only blood-sugar statement is why.bloodSugarNote ("May help support healthy
 *  blood sugar levels."), as requested by the client — don't add stronger wording.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/*
 * Pricing (client-confirmed). Money is kept as integer paise — never floats —
 * so totals stay exact and Razorpay can take `amount` in paise directly.
 */
export const CURRENCY = 'INR'
/** MRP per box of 28 sachets: ₹2,799.00 */
export const MRP_PAISE = 279900
export const DISCOUNT_PERCENT = 20
/** Selling price per box: ₹2,239.20 (MRP − 20%) */
export const PRICE_PAISE = 223920
/** ₹559.80 */
export const SAVE_PAISE = MRP_PAISE - PRICE_PAISE

export const SACHETS_PER_BOX = 28

/**
 * Cash on delivery charge: a flat ₹100 per order, however many boxes (decided 13 Dec 2026;
 * was ₹100 per box), added to COD orders only.
 * COD itself is switched on with COD_ENABLED=true (server/config.ts, vite.config.ts).
 */
export const COD_FEE_PAISE = 10000

/**
 * "Direction for use", verbatim from the sachet back (design-source/final/sachet-back.png).
 * Used wherever serving directions appear outside the approved homepage copy (emails, order page).
 * TODO: confirm against the printed pack (docs/client-blockers.md).
 */
export const DIRECTIONS_FOR_USE = [
  'Pour 1 Sachet (Approx. 36 GM) into 200 ml water or warm milk.',
  'Shake well or use a blender to mix and enjoy your thick & creamy shake.',
] as const
export const MAX_QTY = 10

const inr = new Intl.NumberFormat('en-IN')
/**
 * "₹2,239.20" from paise. `decimals: 'always'` keeps two decimals (selling price, savings);
 * `'never'` shows whole rupees (MRP). Pure integer maths — no float rounding.
 */
export function formatPaise(paise: number, decimals: 'always' | 'never' = 'always') {
  const rupees = Math.trunc(paise / 100)
  if (decimals === 'never') return `₹${inr.format(Math.round(paise / 100))}`
  return `₹${inr.format(rupees)}.${String(Math.abs(paise % 100)).padStart(2, '0')}`
}
/** "2239.20" — decimal string for structured data. */
export const paiseToDecimal = (paise: number) => `${Math.trunc(paise / 100)}.${String(paise % 100).padStart(2, '0')}`

/** Every image the homepage uses. All files live in /public/assets/. */
export const assets = {
  logoMark: '/assets/brand/logo-mark.webp', // 326×220
  wordmark: '/assets/brand/logo-wordmark.webp', // 559×110
  wordmarkCream: '/assets/brand/logo-wordmark-cream.webp',
  // TODO: replace with a new 1200×630 image based on the new hero.
  ogImage: '/assets/brand/og-image.jpg',
  sachetFront: '/assets/product/sachet-front.webp', // 620×908
  sachetTornBody: '/assets/product/sachet-torn-body.webp', // 620×908, top transparent
  sachetFlap: '/assets/product/sachet-flap.webp', // 620×74
  /** Upcoming flavours, box + sachet (3:2): 720×480 and 1200×800. */
  coffee: { small: '/assets/product/coffee-box-and-sachet-720.webp', large: '/assets/product/coffee-box-and-sachet-1200.webp' },
  vanilla: { small: '/assets/product/vanilla-box-and-sachet-720.webp', large: '/assets/product/vanilla-box-and-sachet-1200.webp' },
  glassMilk: '/assets/hero/glass-milk.webp', // 416×915
  glassShake: '/assets/hero/glass-shake.webp', // 416×915, same framing
  howtoFramesJson: '/assets/howto/frames.json',
  /** Low-res placeholders — swap for hi-res files with the same names. */
  ingredient: {
    pea: '/assets/ingredients/pea.webp',
    mung: '/assets/ingredients/mung.webp',
    whey: '/assets/ingredients/whey.webp',
    moringa: '/assets/ingredients/moringa.webp',
    monk: '/assets/ingredients/monk.webp',
    pumpkin: '/assets/ingredients/pumpkin.webp',
    fenugreek: '/assets/ingredients/fenugreek.webp',
    vijaysar: '/assets/ingredients/vijaysar.webp',
  },
} as const

export type IconName = 'scoop' | 'bag' | 'shield' | 'cal' | 'clock' | 'bolt' | 'muscle' | 'leaf' | 'gut'

const ing = assets.ingredient

export const site = {
  brand: {
    name: 'VedikCare',
    tagline: 'Natural Wellness & Diet Support',
  },

  product: {
    name: 'VedikCare Protein Powder',
    flavour: 'Chocolate flavour',
    fullName: 'VedikCare Protein Powder – Chocolate Flavour',
    sachetGrams: 36,
    sachetsPerBox: SACHETS_PER_BOX,
    netGrams: 1008,
    proteinPerSachet: 24,
    kcalPerSachet: 138,
  },

  /** "#x" = a homepage section (scrolls there, or goes to "/#x" from another page); "/x" = a page. */
  nav: [
    { label: 'Shop', href: '/shop' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ],
  navCta: { label: 'Shop Sachets', href: '/shop' },
  /** Customers find their order (order no. + email / mobile) → /order/:token */
  trackOrder: { label: 'Track order', href: '/track' },

  hero: {
    eyebrow: 'Chocolate Protein · Single Serve',
    titleLines: ['One sachet.', 'One perfect'],
    titleAccent: 'shake.',
    subline: '24g protein. Zero added sugar. Crafted with Indian botanicals.',
    primaryCta: { label: 'Shop Sachets →', href: '#shop' },
    secondaryCta: { label: 'See What’s Inside', href: '#ingredients' },
    stats: [
      { value: 24, unit: 'g', label: 'Protein per serve' },
      { value: 0, unit: 'g', label: 'Added sugar' },
      { value: 36, unit: 'g', label: 'Single-serve sachet' },
    ],
    stageLabel: 'Tear open the sachet',
    tearLabel: 'Tear the sachet open',
    dragHint: 'Drag to tear',
    swipeHint: 'Swipe to tear',
    stepWords: { tear: 'Tear.', pour: 'Pour.', crave: 'Crave.' },
    pourAgain: 'Pour again ↻',
    sachetAlt: 'VedikCare Protein Powder chocolate sachet, 36 g',
    glassAlt: 'A glass of milk',
    servingSuggestion: 'Serving suggestion',
    sticker: 'EK SACHET • POORA SWAAD • ',
    orbit: [
      { name: 'Pea protein', src: ing.pea, deg: 200 },
      { name: 'Monk fruit', src: ing.monk, deg: 255 },
      { name: 'Pumpkin seed', src: ing.pumpkin, deg: 320 },
      { name: 'Fenugreek', src: ing.fenugreek, deg: 25 },
      { name: 'Moringa', src: ing.moringa, deg: 115 },
      { name: 'Vijaysar', src: ing.vijaysar, deg: 160 },
    ],
    reward: [
      { big: '24g', small: 'PROTEIN' },
      { big: '0g', small: 'ADDED SUGAR' },
      { big: '138', small: 'KCAL / SERVE' },
    ],
  },

  marquee: ['NO ADDED SUGAR', 'NO ARTIFICIAL SWEETENERS', 'NO FILLERS', '24G PROTEIN', 'SINGLE SERVE', 'CHOCOLATE FLAVOUR'],

  advantage: {
    id: 'advantage',
    eyebrow: 'The sachet advantage',
    titleLines: ['One sachet.', 'One serving.'],
    titleAccent: 'Total convenience.',
    sachetAlt: 'VedikCare Protein Powder chocolate sachet, 36 g',
    usps: [
      {
        icon: 'scoop',
        title: 'No measuring hassle',
        text: 'Pre-measured 36 g serving in every sachet — no scoop, no spills, no guesswork.',
      },
      { icon: 'bag', title: 'Easy to carry', text: 'Slip one in your bag for travel, office or the gym.' },
      { icon: 'shield', title: 'Hygienically packed', text: 'Individually sealed to keep every serve fresh and clean.' },
      { icon: 'cal', title: 'Portion control', text: 'The right amount, every time — 24 g protein per sachet.' },
      { icon: 'clock', title: 'Quick & easy', text: 'Just mix, shake and enjoy.' },
    ] satisfies { icon: IconName; title: string; text: string }[],
  },

  inside: {
    id: 'ingredients',
    eyebrow: 'What’s inside',
    titleLines: ['Proteins, herbs'],
    titleAccent: '& probiotics.',
    intro:
      'A powerful blend of plant and dairy proteins, traditional Indian botanicals and a probiotic — sweetened naturally with monk fruit.',
    sachetAlt: 'VedikCare Protein Powder sachet',
    left: [
      { src: ing.pea, name: 'Pea Protein Isolate', text: 'A high-quality plant protein source.' },
      { src: ing.mung, name: 'Mung Bean Protein', text: 'A natural & light protein for daily nutrition.' },
      { src: ing.whey, name: 'Whey Protein Concentrate', text: 'A complete protein with essential amino acids.' },
      { src: ing.moringa, name: 'Moringa Powder', text: 'A nutrient-rich superfood.' },
    ],
    right: [
      { src: ing.monk, name: 'Monk Fruit', text: 'A plant-based, zero-calorie natural sweetener.' },
      { src: ing.pumpkin, name: 'Pumpkin Seed Powder', text: 'A natural source of protein and nutrients.' },
      { src: ing.fenugreek, name: 'Fenugreek & Vijaysar', text: 'Valued traditional herbs in Indian wellness routines.' },
      { src: null, name: 'Probiotic Blend', text: 'Bacillus coagulans (MTCC 5856), 1 billion CFU per serving.' },
    ] as { src: string | null; name: string; text: string }[],
    probioticBadge: { big: '1B', small: 'CFU' },
    tags: ['Multi-source protein blend', 'Herbal goodness', 'Naturally sweetened with monk fruit', 'Probiotic support'],
  },

  nutrition: {
    id: 'nutrition',
    eyebrow: 'Nutrition per 36 g sachet',
    titleLines: ['Complete nutrition'],
    titleAccent: 'in every serve.',
    stats: [
      { countTo: 24, suffix: 'g', label: 'Protein' },
      { countTo: 138, suffix: '', label: 'kcal energy' },
      { text: '0g', label: 'Added sugar' },
      { text: '1 billion', label: 'Probiotic CFU' },
    ] as { countTo?: number; suffix?: string; text?: string; label: string }[],
    tableTitle: 'NUTRITION INFORMATION',
    tableServing: 'Serving size: 36 g · 28 per pack',
    batchNote: 'Nutrient values may vary between batches.',
    columns: ['NUTRIENT', 'PER 100 G', 'PER SERVE', '%RDA'],
    rows: [
      ['Energy', '384 kcal', '138 kcal', '6.9%'],
      ['Protein', '66.6 g', '24 g', '44.44%'],
      ['Carbohydrate', '14.3 g', '5.2 g', '1.73%'],
      ['Total sugar', '3.5 g', '1.3 g', '**'],
      ['Added sugar', '0 g', '0 g', '0.0%'],
      ['Dietary fibre', '5.3 g', '1.9 g', '6.33%'],
      ['Total fat', '6.8 g', '2.4 g', '3.58%'],
      ['Saturated fat', '2.0 g', '0.7 g', '3.18%'],
      ['Trans fat', '0 g', '0 g', '0.0%'],
      ['Cholesterol', '18 mg', '6.5 mg', '**'],
      ['Sodium', '60 mg', '22 mg', '1.1%'],
      ['Probiotic (B. coagulans)', '2.77 billion CFU', '1 billion CFU', '**'],
    ] as [string, string, string, string][],
    footnote:
      '%RDA calculated as per 2000 kcal diet for men at sedentary work as per ICMR-NIN 2020 Guidelines. ** %RDA value not established.',
  },

  why: {
    id: 'benefits',
    eyebrow: 'Why VedikCare',
    titleLines: ['Protein for your'],
    titleAccent: 'everyday wellness.',
    intro:
      'High-quality proteins, natural herbs and a probiotic blend to support your daily nutrition and active lifestyle.',
    benefits: [
      { icon: 'bolt', title: 'Energy support', text: 'A protein-rich serve to keep you going through the day.' },
      { icon: 'muscle', title: 'Muscle recovery', text: '24 g protein per sachet for your post-workout nutrition.' },
      { icon: 'leaf', title: 'Daily nutrition', text: 'Multi-source proteins plus moringa, pumpkin seed and herbs.' },
      { icon: 'gut', title: 'Gut friendly', text: 'With a probiotic — Bacillus coagulans, 1 billion CFU per serving.' },
    ] satisfies { icon: IconName; title: string; text: string }[],
    /** Client-requested note under the benefit cards (double-star tag). */
    bloodSugarNote: 'May help support healthy blood sugar levels.',
    whoTitle: 'WHO CAN USE IT',
    // Only "who" items here — benefit statements live in the cards and the ** note above.
    who: ['For men & women'],
  },

  howTo: {
    id: 'how-to-use',
    eyebrow: 'How to use',
    title: 'Make your shake.',
    strip: 'Pour · Shake · Enjoy · Pour · Shake · Enjoy · Pour · Shake · Enjoy ·',
    steps: [
      { num: '01', title: 'Pour', text: 'Empty 1 sachet (approx. 36 g) into 200 ml water or milk.' },
      { num: '02', title: 'Shake', text: 'Shake well or use a blender to mix.' },
      { num: '03', title: 'Enjoy', text: 'Your thick & creamy protein shake is ready.' },
    ],
    glassLabel: 'Cocoa powder pouring into a glass of milk and blending into a creamy chocolate shake',
    sachetAlt: 'Opened VedikCare sachet',
    servingSuggestion: 'Serving suggestion',
    pills: [
      { big: '24g', small: 'PROTEIN' },
      { big: '0g', small: 'ADDED SUGAR' },
      { big: '138', small: 'KCAL / SERVE' },
    ],
    whenLabel: 'WHEN TO USE',
    when: [
      { title: 'After workout', text: 'Supports your post-workout nutrition.' },
      { title: 'In the morning', text: 'A protein-rich start to your day.' },
      { title: 'As a healthy snack', text: 'A convenient and nourishing option anytime.' },
    ],
    scrollHint: 'SCROLL TO MAKE YOUR SHAKE ↓',
  },

  shop: {
    id: 'shop',
    eyebrow: 'Shop',
    titleLines: ['VedikCare Protein Powder'],
    titleAccent: 'Chocolate flavour',
    packLine: 'Box of 28 sachets × 36 g (1,008 g) · 24 g protein per sachet',
    price: {
      sellingLabel: 'Selling price',
      mrpLabel: 'Original price (MRP)',
      mrpNote: 'MRP (incl. of all taxes)',
      badge: `${DISCOUNT_PERCENT}% OFF`,
      save: (amount: string) => `You save ${amount}`,
      perSachet: (amount: string) => `· ≈ ${amount} per sachet`,
    },
    tags: ['No added sugar', 'No artificial sweeteners', 'No fillers'],
    vegTag: 'Vegetarian',
    sachetsAlt: 'VedikCare Protein Powder sachets',
    decrease: 'Decrease quantity',
    increase: 'Increase quantity',
    qtyLabel: 'Quantity (boxes)',
    addToCart: 'Add to cart',
    added: 'Added ✓',
    buyNow: 'Buy now',
    note: 'Sold as a box of 28 — sachets are not sold individually. Free delivery · secure payment via Razorpay.',
    /** Shown after the note while cash on delivery is switched on (COD_ENABLED). */
    codNote: `Cash on delivery available for ${formatPaise(COD_FEE_PAISE, 'never')} extra per order.`,
    /** Flavour row under the pack line. Only an in-stock flavour can be ordered (the cart is chocolate only). */
    flavourLabel: 'Flavour',
    flavours: [
      { name: 'Chocolate', inStock: true },
      { name: 'Coffee', inStock: false },
      { name: 'Vanilla', inStock: false },
    ],
    outOfStock: 'Out of stock',
    /** Cards for flavours that are shown but can't be ordered yet. */
    upcoming: {
      /** Anchor of the cards (the homepage strip after the hero links here). */
      id: 'flavours',
      /** Homepage strip right after the hero. */
      strip: {
        eyebrow: 'New flavours',
        title: (names: string) => `${names} — coming soon`,
        text: 'Out of stock for now. Take a first look.',
        link: 'See the new flavours',
      },
      eyebrow: 'New flavours',
      title: 'Coming soon',
      packLine: 'Box of 28 sachets × 36 g',
      items: [
        {
          id: 'coffee',
          title: 'Coffee flavour',
          text: 'The same 24 g protein per sachet, with no added sugar, artificial sweeteners or fillers — now in coffee. Out of stock right now; back soon.',
          alt: 'VedikCare Protein Powder, coffee flavour: a box of 28 serves and a single-serve sachet',
          image: assets.coffee,
        },
        {
          id: 'vanilla',
          title: 'Vanilla flavour',
          text: 'The same 24 g protein per sachet, with no added sugar, artificial sweeteners or fillers — now in vanilla. Out of stock right now; back soon.',
          alt: 'VedikCare Protein Powder, vanilla flavour: a box of 28 serves and a single-serve sachet',
          image: assets.vanilla,
        },
      ],
    },
  },

  company: {
    marketedBy: {
      title: 'Marketed by',
      name: 'Vedik Nutra (OPC) Pvt. Ltd.',
      address: 'FL-602, Swarnvilla-1, Opp. Swarsangini, Vesu, Surat, Chorasi, SMC, Gujarat 395007',
      fssai: '10726997001000',
    },
    manufacturedBy: {
      title: 'Manufactured by',
      name: 'S. B. Biotech Herbals Pvt. Ltd.',
      address: '16, G.I.D.C., Kabilpore, Navsari-396424 (Guj.), India',
      fssai: '10718015000161',
    },
  },

  /*
   * Client details (emails and contact person supplied 8 Dec 2026).
   * TODO: phone/WhatsApp number and social URLs are still placeholders.
   */
  contact: {
    /** Main address: invoices, footer, Contact page. */
    email: 'contact@vedikcare.in',
    /** Second address, shown beside the main one on the Contact page and in the footer. */
    emailAlt: 'info.vedikcare@gmail.com',
    person: { name: 'Sakshi Singla', role: 'Founder, VedikCare' },
    phone: '[PHONE / WHATSAPP]',
    city: 'Surat, Gujarat',
  },
  socials: [
    { id: 'instagram', label: 'VedikCare on Instagram', href: '#' },
    { id: 'facebook', label: 'VedikCare on Facebook', href: '#' },
    { id: 'whatsapp', label: 'Chat with VedikCare on WhatsApp', href: '#' },
    { id: 'youtube', label: 'VedikCare on YouTube', href: '#' },
  ] as { id: 'instagram' | 'facebook' | 'whatsapp' | 'youtube'; label: string; href: string }[],
  /** TODO (checkout phase): build these pages — Razorpay requires them before live activation. */
  policies: {
    contact: '/contact',
    shipping: '/shipping-policy',
    refund: '/refund-policy',
    privacy: '/privacy-policy',
    terms: '/terms',
  },

  /** Footer — "Sachet Seal" (design-source/approved-design/Footer_SachetSeal.dc.html). */
  footer: {
    tearHere: 'TEAR HERE',
    eyebrow: 'Before you go',
    title: 'Ek sachet.',
    titleAccent: 'Poora swaad.',
    cta: { label: 'Shop Sachets →', href: '/shop' },
    ticket: {
      eyebrow: 'TEAR OFF A LITTLE EXTRA',
      title: 'Recipes, tips & launch updates.',
      inputLabel: 'Email or WhatsApp number',
      submit: 'Count me in',
      error: 'Enter a valid email or a 10-digit Indian mobile number.',
      success: 'Done — welcome to the VedikCare family.',
      stubBig: '24g',
      stubSmall: 'PROTEIN / SACHET',
    },
    tagline: 'Natural Wellness & Diet Support.',
    columns: {
      shop: {
        title: 'SHOP',
        links: [
          { label: 'Protein Powder — Chocolate', href: '/shop' },
          { label: 'Box of 28 sachets', href: '/shop' },
          { label: 'FAQs', href: '/shop#faq' },
        ],
      },
      learn: {
        title: 'LEARN',
        links: [
          { label: 'About VedikCare', href: '/about' },
          { label: 'Benefits', href: '#benefits' },
          { label: 'Ingredients', href: '#ingredients' },
          { label: 'Nutrition', href: '#nutrition' },
          { label: 'How to use', href: '#how-to-use' },
        ],
      },
      help: {
        title: 'HELP',
        track: 'Track your order',
        links: [
          { label: 'Contact us', key: 'contact' },
          { label: 'Shipping policy', key: 'shipping' },
          { label: 'Refund & cancellation', key: 'refund' },
          { label: 'Privacy policy', key: 'privacy' },
          { label: 'Terms of service', key: 'terms' },
        ] as { label: string; key: 'contact' | 'shipping' | 'refund' | 'privacy' | 'terms' }[],
      },
      contactTitle: 'CONTACT',
    },
    trust: ['Secure payments by Razorpay', 'UPI · Cards · Netbanking', '100% vegetarian', 'FSSAI licensed', 'Made in Bharat'],
    allergen: 'Contains milk. May contain traces of soy & nuts.',
    caution:
      'Do not exceed the recommended daily usage. Pregnant or lactating women, individuals with food allergies or medical conditions should consult a healthcare professional before use. Keep out of reach of children.',
    copyright: '© 2026 Vedik Nutra (OPC) Pvt. Ltd. All rights reserved.',
    backToTop: 'Back to top ↑',
  },

  seo: {
    // Production domain (canonical, OG and JSON-LD URLs, sitemap.xml, robots.txt). vedikcare.in redirects here (Vercel).
    siteUrl: 'https://www.vedikcare.in',
    title: 'VedikCare Protein Powder – Chocolate | One sachet. One perfect shake.',
    description:
      'VedikCare chocolate protein powder in single-serve 36 g sachets: 24 g protein, zero added sugar, no artificial sweeteners, no fillers. Plant and dairy proteins with Indian botanicals and a probiotic (1 billion CFU).',
    locale: 'en_IN',
  },
}

export type Site = typeof site
