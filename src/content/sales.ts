/**
 * Copy for the sales page, the front page ("/").
 * Same rules as site.ts: only facts from the pack / catalogue, no invented reviews, badges or claims.
 * Prices, nutrition values and allergen wording are read from site.ts, never repeated here.
 */
import { assets, site } from './site.js'

const ing = assets.ingredient
const photo = (name: string, large: [number, number], small: number) => ({
  src: `/assets/sales/${name}-${large[0]}.webp`,
  srcSet: `/assets/sales/${name}-${small}.webp ${small}w, /assets/sales/${name}-${large[0]}.webp ${large[0]}w`,
  width: large[0],
  height: large[1],
})

export const sales = {
  photos: {
    hero: photo('box-and-sachet', [1220, 1024], 780),
    sachets: photo('sachets-in-box', [1054, 556], 700),
    box: photo('box', [1130, 964], 700),
  },

  hero: {
    title: '24 g of protein. Nothing to measure.',
    sub: 'Chocolate protein powder in single-serve sachets. Tear, pour, shake and you’re done.',
    buy: 'Buy now',
    more: 'See what’s inside',
    photoAlt: 'A box of VedikCare chocolate protein powder with one 36 g sachet in front of it',
  },

  /** The pack's own "NO" block. */
  no: { big: 'No', items: ['added sugar', 'artificial sweeteners', 'fillers'] },

  sachet: {
    title: 'One sachet is one shake.',
    text: 'Every sachet holds 36 g, already measured and individually sealed. Take one out, leave the rest in the box.',
    photoAlt: 'An open box showing the row of sealed sachets inside, beside a closed box and a single sachet',
    tableTitle: 'A tub and scoop compared with a VedikCare sachet',
    cols: ['', 'Tub and scoop', 'VedikCare sachet'],
    rows: [
      ['Measuring', 'Scoop and level it each time', 'Already measured: 36 g'],
      ['Taking it along', 'Carry the tub, or repack it', 'Slip one in your bag'],
      ['Keeping it clean', 'The same tub, opened every day', 'Sealed until you tear it'],
    ],
  },

  inside: {
    title: 'What’s in it',
    /** One sentence per line; each word with a picture shows it inline. */
    lines: [
      ['Protein from ', { word: 'pea', src: ing.pea }, ', ', { word: 'mung bean', src: ing.mung }, ' and ', { word: 'whey', src: ing.whey }, '.'],
      ['Goodness from ', { word: 'moringa', src: ing.moringa }, ' and ', { word: 'pumpkin seed', src: ing.pumpkin }, '.'],
      ['Traditional herbs: ', { word: 'fenugreek', src: ing.fenugreek }, ' and ', { word: 'vijaysar', src: ing.vijaysar }, '.'],
      ['Sweetened with ', { word: 'monk fruit', src: ing.monk }, '.'],
    ] as (string | { word: string; src: string })[][],
    probiotic: 'Plus a probiotic: Bacillus coagulans (MTCC 5856), 1 billion CFU in every serving.',
    listLabel: 'Full ingredient list',
    /** From the back of the sachet. TODO: confirm against the printed pack. */
    list: 'Pea protein isolate, mung bean protein, whey protein concentrate, cocoa powder, chocolate flavour, pumpkin seed powder, monk fruit extract, cumin powder, fenugreek powder, ajwain powder, moringa powder, vijaysar powder, probiotic (Bacillus coagulans MTCC 5856, providing 1 billion CFU per serving). Contains nature identical flavour.',
  },

  /** `still` is for visitors who have animations turned off: the glass doesn't mix as they scroll. */
  make: { title: 'Scroll to make one', still: 'How to make one' },

  nutrition: { title: 'What one sachet gives you', cols: ['Per 36 g sachet', 'Amount', '% RDA'] },

  order: {
    id: 'order',
    title: 'Choose your boxes',
    photoAlt: 'A box of VedikCare chocolate protein powder, 28 serves',
    options: [1, 2, 3],
    legend: 'Number of boxes',
    boxes: (n: number) => `${n} ${n === 1 ? 'box' : 'boxes'}`,
    shakes: (n: number) => `${n} shakes`,
    perShake: (amount: string) => `About ${amount} a shake`,
    mrp: 'MRP (incl. of all taxes)',
    save: 'You save',
    shipping: 'Shipping',
    total: 'You pay',
    add: 'Add to cart',
    more: 'Need more than 3? Change the quantity in your cart.',
    pay: 'Secure payment by Razorpay: UPI, cards and netbanking.',
  },

  faqTitle: 'Questions people ask',
  faq: [
    { q: 'When should I have it?', a: 'After a workout, in the morning, or as a snack at any time of day.' },
    {
      q: 'Is it vegetarian? Is it vegan?',
      a: `It is 100% vegetarian. It is not vegan, because it has whey protein, which comes from milk.`,
    },
    { q: 'Does it contain allergens?', a: site.footer.allergen },
    {
      q: 'If there’s no added sugar, what makes it sweet?',
      a: 'Monk fruit, a plant-based, zero-calorie sweetener. Each sachet has 1.3 g of total sugar and 0 g of added sugar.',
    },
    { q: 'Can I buy a single sachet?', a: `No. It is sold as a box of ${site.product.sachetsPerBox} sachets.` },
    {
      q: 'How should I store it?',
      a: 'In a cool, dry and dark place, away from direct sunlight. Keep each sachet sealed until you use it, and finish it as soon as you open it.',
    },
    { q: 'Should anyone check with a doctor first?', a: site.footer.caution },
  ],

  footer: { home: 'Visit the full VedikCare site' },
}
