/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  VedikCare — all homepage copy, facts and asset paths live here.
 *  Change text in this file; components read from it and never hard-code copy.
 *
 *  COMPLIANCE: only facts supplied by the client are used. Do not add
 *  testimonials, ratings, certifications or new health claims.
 *  "Helps maintain healthy blood sugar levels" must stay worded exactly so.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// TODO: confirm with client — the box shows MRP ₹2,499 for 28 sachets.
export const PRICE = {
  amount: 2499,
  currency: 'INR',
  symbol: '₹',
  label: 'MRP',
} as const

// TODO: confirm with client — replace with the real checkout / product URL.
export const CHECKOUT_URL = '#shop'

export const formatINR = (n: number) => new Intl.NumberFormat('en-IN').format(n)

/** Drop files into /public/assets/ with exactly these names. */
export const assets = {
  logo: { src: '/assets/logo.png', label: 'Logo', ratio: '3 / 1' },
  sachetFront: { src: '/assets/sachet-front.webp', label: 'Front sachet (transparent)', ratio: '11 / 16' },
  sachetBack: { src: '/assets/sachet-back.webp', label: 'Back sachet (transparent)', ratio: '11 / 16' },
  box: { src: '/assets/box.webp', label: 'Box of 28 sachets (transparent)', ratio: '4 / 3' },
  lifestyle1: { src: '/assets/lifestyle-1.webp', label: 'Lifestyle — after workout', ratio: '4 / 5' },
  lifestyle2: { src: '/assets/lifestyle-2.webp', label: 'Lifestyle — morning', ratio: '4 / 5' },
  lifestyle3: { src: '/assets/lifestyle-3.webp', label: 'Lifestyle — healthy snack', ratio: '4 / 5' },
  ogImage: { src: '/assets/og-image.jpg', label: 'Social share image 1200×630', ratio: '1200 / 630' },
} as const

export const site = {
  brand: {
    name: 'VedikCare',
    tagline: 'Natural Wellness & Diet Support',
  },

  product: {
    name: 'Protein Powder',
    flavour: 'Chocolate',
    fullName: 'VedikCare Protein Powder – Chocolate Flavour',
    sachetGrams: 36,
    sachetsPerBox: 28,
    netGrams: 1008,
    proteinPerSachet: 24,
  },

  nav: [
    { label: 'Benefits', href: '#benefits' },
    { label: 'Ingredients', href: '#ingredients' },
    { label: 'Nutrition', href: '#nutrition' },
    { label: 'How to Use', href: '#how-to-use' },
    { label: 'Shop', href: '#shop' },
  ],
  navCta: { label: 'Buy Now', href: '#shop' },

  hero: {
    eyebrow: 'Protein Powder · Chocolate Flavour',
    titleLines: ['24g Protein.', 'Zero Added Sugar.'],
    subline: 'Chocolate protein, crafted with Indian botanicals.',
    primaryCta: { label: 'Shop Now', href: '#shop' },
    secondaryCta: { label: "See What's Inside", href: '#ingredients' },
    facts: ['Vegetarian', '36 g single-serve sachet', 'Probiotic · 1 billion CFU'],
    badge: '24 G PROTEIN • SINGLE SERVE • ',
    badgeCenter: '24g',
    scrollCue: 'Scroll',
  },

  marquee: ['No Added Sugar', 'No Artificial Sweeteners', 'No Fillers', '24g Protein', 'Single Serve'],

  oneSachet: {
    eyebrow: 'Pre-measured · 36 g',
    title: ['One Sachet.', 'One Serving.'],
    note: '1 sachet = 1 serving = 36 g',
    usps: [
      { icon: 'measure', title: 'No measuring hassle', text: 'Pre-measured 36 g in every sachet.' },
      { icon: 'carry', title: 'Easy to carry', text: 'Slips into a bag, a desk drawer or a gym kit.' },
      { icon: 'shield', title: 'Hygienically packed', text: 'Each serving sealed in its own sachet.' },
      { icon: 'portion', title: 'Portion control', text: 'The same 36 g serving, every time.' },
      { icon: 'quick', title: 'Quick & easy', text: 'Tear, pour, shake. That’s it.' },
    ],
  },

  benefits: {
    eyebrow: 'On the box',
    title: 'Benefits',
    items: [
      { icon: 'muscle', label: 'Muscle Recovery' },
      { icon: 'gut', label: 'Gut Friendly' },
      { icon: 'soluble', label: 'Quickly Soluble' },
      { icon: 'probiotic', label: 'Probiotics Blend' },
    ],
    claims: ['No added sugar', 'No artificial sweeteners', 'No fillers'],
  },

  inside: {
    eyebrow: "What's inside",
    title: 'Every sachet, ingredient by ingredient.',
    intro: 'A plant + dairy protein blend, six Indian botanicals, a probiotic, monk fruit and cocoa.',
    hint: 'Keep scrolling',
    groups: [
      {
        id: 'proteins',
        title: 'Plant & Dairy Proteins',
        line: 'Three proteins, 24 g in every sachet.',
        items: [
          { art: 'pea', name: 'Pea Protein Isolate', text: 'Plant protein drawn from yellow peas.' },
          { art: 'mung', name: 'Mung Bean Protein', text: 'Plant protein from green gram, a staple of Indian kitchens.' },
          { art: 'milk', name: 'Whey Protein Concentrate', text: 'Dairy protein from milk.' },
        ],
      },
      {
        id: 'botanicals',
        title: 'Indian Botanicals',
        line: 'Six ingredients familiar to Indian kitchens.',
        items: [
          { art: 'moringa', name: 'Moringa', text: 'Leaves of the drumstick tree.' },
          { art: 'fenugreek', name: 'Fenugreek', text: 'Methi — a familiar spice and leaf in Indian cooking.' },
          { art: 'vijaysar', name: 'Vijaysar', text: 'Heartwood of the Indian kino tree, a traditional Indian botanical.' },
          { art: 'cumin', name: 'Cumin', text: 'Jeera — the warm, earthy seed in every Indian kitchen.' },
          { art: 'ajwain', name: 'Ajwain', text: 'Carom seeds with a bright, thyme-like aroma.' },
          { art: 'pumpkin', name: 'Pumpkin Seed', text: 'Seeds of the pumpkin, ground into the blend.' },
        ],
      },
      {
        id: 'probiotic',
        title: 'Probiotic',
        line: '1 billion CFU per serving.',
        items: [
          {
            art: 'probiotic',
            name: 'Bacillus coagulans MTCC 5856',
            text: 'A spore-forming probiotic strain — 1 billion CFU in every serving.',
          },
        ],
      },
      {
        id: 'sweet',
        title: 'Monk Fruit & Cocoa',
        line: 'Chocolatey and sweet, with no added sugar.',
        items: [
          { art: 'monk', name: 'Monk Fruit Extract', text: 'Sweetness from monk fruit — no artificial sweeteners.' },
          { art: 'cocoa', name: 'Cocoa Powder', text: 'Real cocoa for a rich chocolate flavour.' },
        ],
      },
    ],
  },

  nutrition: {
    eyebrow: 'Nutrition',
    title: 'Per 36 g serving.',
    stats: [
      { value: 24, unit: 'g', label: 'Protein', countUp: true },
      { value: 138, unit: 'kcal', label: 'Energy', countUp: true },
      { value: 0, unit: 'g', label: 'Added sugar', countUp: false },
      { value: 1, unit: 'billion CFU', label: 'Probiotic', countUp: false },
    ],
    tableTitle: 'Nutritional Information',
    tableServing: 'Per serving (36 g)',
    servingGrams: 36,
    barNote: 'Gold bars show each nutrient’s share of the 36 g serving by weight.',
    rows: [
      { name: 'Energy', value: '138 kcal' },
      { name: 'Protein', value: '24 g', grams: 24 },
      { name: 'Carbohydrate', value: '5.2 g', grams: 5.2 },
      { name: 'Total sugar', value: '1.3 g', grams: 1.3, indent: true },
      { name: 'Added sugar', value: '0 g', grams: 0, indent: true },
      { name: 'Dietary fibre', value: '1.9 g', grams: 1.9 },
      { name: 'Total fat', value: '2.4 g', grams: 2.4 },
      { name: 'Saturated fat', value: '0.7 g', grams: 0.7, indent: true },
      { name: 'Trans fat', value: '0 g', grams: 0, indent: true },
      { name: 'Cholesterol', value: '6.5 mg' },
      { name: 'Sodium', value: '22 mg' },
      { name: 'Probiotic', value: '1 billion CFU' },
    ],
  },

  audience: {
    eyebrow: "Who it's for",
    title: 'Made for everyday routines.',
    tiles: [
      { icon: 'people', title: 'Men & Women', text: 'One sachet, one serving, for adults alike.' },
      {
        icon: 'drop',
        title: 'Healthy blood sugar support',
        text: 'Helps maintain healthy blood sugar levels. No added sugar, sweetened with monk fruit extract.',
      },
      { icon: 'sun', title: 'Daily energy', text: '138 kcal and 24 g protein in every sachet.' },
      { icon: 'scoop', title: 'Protein diet', text: '24 g protein per sachet, pre-measured.' },
    ],
  },

  howTo: {
    eyebrow: 'How to use',
    title: 'Pour. Shake. Enjoy.',
    steps: [
      { art: 'pour', title: 'Pour', text: 'Pour 1 sachet (approx. 36 g) into 200 ml water or warm milk.' },
      { art: 'shake', title: 'Shake', text: 'Shake well or blend.' },
      { art: 'enjoy', title: 'Enjoy', text: 'Enjoy your thick & creamy shake.' },
    ],
  },

  whenTo: {
    eyebrow: 'When to use',
    title: 'Fits into your day.',
    cards: [
      { image: 'lifestyle1', title: 'After Workout', text: '24 g protein, ready in one shake.' },
      { image: 'lifestyle2', title: 'In the Morning', text: 'Start the day with a thick, chocolatey shake.' },
      { image: 'lifestyle3', title: 'As a Healthy Snack', text: '138 kcal with no added sugar, easy to carry.' },
    ],
  },

  shop: {
    eyebrow: 'Shop',
    title: 'Protein Powder',
    flavour: 'Chocolate Flavour',
    packLine: '28 sachets × 36 g',
    netLine: 'Net quantity 1,008 g',
    tags: ['Vegetarian', 'No added sugar', '24 g protein / sachet'],
    buyLabel: 'Buy Now',
    qtyLabel: 'Quantity (boxes)',
    maxQty: 10,
  },

  company: {
    marketedBy: {
      title: 'Marketed by',
      name: 'Vedik Nutra (OPC) Pvt. Ltd.',
      address: 'FL-602, Swarnvilla-1, Opp. Swarsangini, Vesu, Surat, Gujarat 395007',
      fssai: '10726997001000',
    },
    manufacturedBy: {
      title: 'Manufactured by',
      name: 'S. B. Biotech Herbals Pvt. Ltd.',
      address: '16, G.I.D.C., Kabilpore, Navsari-396424 (Guj.)',
      fssai: '10718015000161',
    },
  },

  footer: {
    cta: 'One sachet. One serving.',
    allergen: 'Allergen: Contains milk. May contain traces of soy & nuts.',
    caution:
      'Caution: Do not exceed recommended daily usage. Pregnant or lactating women and people with food allergies or medical conditions should consult a healthcare professional. Keep out of reach of children.',
    // TODO: replace placeholder links with the client's real profiles.
    socials: [
      { label: 'Instagram', href: '#' },
      { label: 'Facebook', href: '#' },
      { label: 'YouTube', href: '#' },
    ],
  },

  seo: {
    // TODO: confirm with client — production domain (used for canonical, OG and JSON-LD URLs).
    siteUrl: 'https://www.vedikcare.example',
    title: 'VedikCare Protein Powder – Chocolate | 24g Protein, No Added Sugar',
    description:
      'VedikCare chocolate protein powder: 24 g protein per 36 g sachet, no added sugar, no artificial sweeteners, no fillers. Plant + dairy protein with Indian botanicals and a probiotic.',
    locale: 'en_IN',
  },
}

export type Site = typeof site
