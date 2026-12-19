/**
 * Copy for the About, Shop and Contact pages. Same rules as site.ts: only facts from the
 * pack / catalogue, no cures or treatment claims, no invented ratings, dates or people.
 * The founder story (about.story, about.note) is the client's own text (supplied 8 Dec 2026),
 * kept as written apart from the brand spelling "VedikCare". Its diabetes mentions describe the
 * founder's motivation — never turn them into claims about what the product does.
 * TODO (client): support hours for Contact.
 */
import { COD_ENABLED } from '../lib/features.js'
import { COD_FEE_PAISE, formatPaise, SACHETS_PER_BOX, site } from './site.js'

const { product, company } = site
const codFee = formatPaise(COD_FEE_PAISE, 'never')

export const pages = {
  about: {
    meta: {
      title: 'About VedikCare — Not Just Protein. Nutrition with a Purpose.',
      description:
        'The story behind VedikCare: founder Sakshi Singla set out to look beyond protein alone, bringing thoughtfully selected ingredients together in one pre-measured sachet.',
    },
    hero: {
      eyebrow: 'About VedikCare',
      titleLines: ['Not just protein.'],
      titleAccent: 'Nutrition with a purpose.',
      intro:
        'VedikCare brings protein together with carefully selected ingredients — Indian botanicals and a probiotic — in one pre-measured chocolate sachet. Because everyone deserves to understand what goes into their nutrition.',
      primaryCta: { label: 'Read our story ↓', href: '#our-story' },
      secondaryCta: { label: 'Shop Sachets →', href: '/shop' },
    },
    story: {
      id: 'our-story',
      eyebrow: 'The story behind VedikCare',
      titleLines: ['A vision that began'],
      titleAccent: 'with a question.',
      founder: { name: 'Sakshi Singla', role: 'Founder, VedikCare', initials: 'SS' },
      lead: 'Every meaningful journey begins with a thought. For Sakshi Singla, the founder of VedikCare, that thought was simple:',
      question: 'Why should nutrition be limited to just protein when the human body needs so much more?',
      chapters: [
        {
          title: null,
          paragraphs: [
            'Her journey towards creating VedikCare began with curiosity, conversations with doctors and a desire to understand what people actually need from their daily nutrition.',
            'As she explored the nutritional supplement industry and interacted with medical professionals, she began noticing a pattern. Many products seemed to follow a similar approach: source protein in bulk, package it under a brand name and bring it to the market.',
            'But something felt missing.',
            'Where was the consideration for the everyday nutritional requirements of an ordinary person? Where were the thoughtfully combined ingredients that could complement protein intake and address other nutritional needs?',
            'Sakshi began questioning whether the industry was focusing too much on selling protein and too little on understanding nutrition as a whole.',
          ],
        },
        {
          title: 'When nutrition became personal',
          paragraphs: [
            'One area that particularly caught her attention was diabetes awareness and the nutritional challenges faced by people living with diabetes.',
            'She recognised that nutrition is not a one-size-fits-all concept. People managing diabetes often need to pay closer attention to their food choices, nutritional intake and overall health.',
            'Muscle health was another important consideration. Maintaining muscle strength and meeting adequate protein requirements can become especially important as people age or experience health-related nutritional challenges.',
            'This made her think beyond conventional protein supplements.',
            'She wanted to explore formulations that considered not just protein quantity, but also complementary ingredients, everyday nutritional requirements and the specific needs of different individuals.',
            'Her intention was not to create another product that simply occupied space on a retail shelf. She wanted to contribute to a more thoughtful approach to everyday nutrition.',
          ],
        },
        {
          title: 'The idea that became VedikCare',
          paragraphs: [
            'The more she explored, the clearer her vision became.',
            'What if people could get a thoughtfully formulated nutritional product that brought together protein and other carefully selected ingredients in a single package?',
            'What if nutrition could be made simpler, more practical and more considerate of people with different nutritional priorities?',
            'That idea became the foundation of VedikCare.',
            'Instead of following the conventional repackaging approach, VedikCare aims to focus on ingredient selection and purposeful formulation. Each ingredient should have a reason to be included, and every formulation should be developed with a clear nutritional objective.',
            'The goal is to bring together complementary nutritional ingredients rather than asking people to navigate multiple products without understanding how they fit into their daily routine.',
          ],
        },
        {
          title: 'A mission beyond selling supplements',
          paragraphs: [
            'For Sakshi, VedikCare represents more than a business opportunity.',
            'It represents a commitment to making people think differently about nutrition.',
            'She envisions a future where people become more aware of what they consume, where nutritional products are designed with greater thought and where convenience does not come at the cost of formulation quality.',
            'Diabetes awareness, muscle health and everyday nutritional requirements remain important considerations in this vision.',
            'VedikCare aspires to make sensible nutrition more accessible through thoughtfully developed products, responsible ingredient choices and a commitment to transparency.',
          ],
        },
      ],
    },
    note: {
      eyebrow: 'A note from Sakshi Singla',
      paragraphs: [
        'When I started exploring the world of protein and nutritional supplements, I realised that there was an opportunity to think differently.',
        'I kept coming back to one question: Are we really giving people what their bodies need, or are we simply giving them another product to purchase?',
        'I wanted to build something that looked beyond protein alone. Something that considered everyday nutritional requirements, the importance of muscle health and the additional care that people managing diabetes may need when making nutritional choices.',
        'That thought became VedikCare.',
        'I know that building meaningful nutrition products requires research, responsibility and continuous learning. My vision is to bring together thoughtfully selected ingredients in sensible formulations that make everyday nutrition easier to understand and incorporate into life.',
        'For me, VedikCare is a mission to make nutrition more meaningful, one formulation at a time.',
      ],
    },
    beliefs: {
      eyebrow: 'From vision to sachet',
      titleLines: ['Good nutrition'],
      titleAccent: 'shouldn’t be complicated.',
      items: [
        {
          icon: 'scoop',
          title: 'Simple should be easy',
          text: `One sachet is one serve: ${product.sachetGrams} g, pre-measured. No scoop, no spills, no guesswork — at home, at work or on the road.`,
        },
        {
          icon: 'leaf',
          title: 'Rooted in Indian wellness',
          text: 'Moringa, fenugreek and vijaysar — herbs valued in Indian wellness routines — sit alongside modern plant and dairy proteins.',
        },
        {
          icon: 'shield',
          title: 'Honest labels',
          text: 'Every nutrient is on the pack and on this site. No added sugar, no artificial sweeteners, no fillers.',
        },
      ] as const,
    },
    recipe: {
      eyebrow: 'The recipe',
      titleLines: ['What goes in,'],
      titleAccent: 'what stays out.',
      inTitle: 'In every sachet',
      in: [
        'Pea protein isolate',
        'Mung bean protein',
        'Whey protein concentrate',
        'Moringa powder',
        'Pumpkin seed powder',
        'Fenugreek & vijaysar',
        'Monk fruit (natural sweetener)',
        'Bacillus coagulans (MTCC 5856) probiotic',
      ],
      outTitle: 'Never added',
      out: ['Added sugar', 'Artificial sweeteners', 'Fillers'],
      outNote: 'Contains milk. 100% vegetarian.',
    },
    numbers: [
      { big: `${product.proteinPerSachet}g`, small: 'Protein per sachet' },
      { big: '0g', small: 'Added sugar' },
      { big: '1B', small: 'Probiotic CFU per serve' },
      { big: String(SACHETS_PER_BOX), small: 'Sachets in every box' },
    ],
    makers: {
      eyebrow: 'Made in Bharat',
      titleLines: ['Who makes'],
      titleAccent: 'VedikCare.',
      intro: 'VedikCare is marketed from Surat and manufactured in Navsari, Gujarat, by FSSAI-licensed companies.',
      companies: [company.marketedBy, company.manufacturedBy],
      badges: ['FSSAI licensed', '100% vegetarian', 'Made in Bharat'],
    },
    cta: {
      title: 'Ready for your first shake?',
      text: `A box of ${SACHETS_PER_BOX} sachets — one perfect chocolate shake each.`,
      primary: { label: 'Shop Sachets →', href: '/shop' },
      secondary: { label: 'Ask us anything', href: '/contact' },
    },
  },

  shop: {
    meta: {
      title: 'Shop VedikCare Protein Powder – Chocolate | Box of 28 sachets',
      description:
        'Buy VedikCare chocolate protein powder: a box of 28 single-serve 36 g sachets with 24 g protein each, zero added sugar and a probiotic. Secure payment by Razorpay.',
    },
    crumbs: 'Shop',
    highlights: [
      { icon: 'muscle', big: `${product.proteinPerSachet} g`, small: 'protein per sachet' },
      { icon: 'leaf', big: '0 g', small: 'added sugar' },
      { icon: 'gut', big: '1 billion', small: 'probiotic CFU' },
      { icon: 'scoop', big: `${product.sachetGrams} g`, small: 'single-serve sachet' },
    ] as const,
    details: {
      eyebrow: 'Product details',
      titleLines: ['Everything'],
      titleAccent: 'in the box.',
      rows: [
        ['Product', product.name],
        ['Flavour', 'Chocolate'],
        ['Pack', `Box of ${SACHETS_PER_BOX} sachets × ${product.sachetGrams} g`],
        ['Net weight', `${product.netGrams.toLocaleString('en-IN')} g`],
        ['Protein', `${product.proteinPerSachet} g per sachet`],
        ['Energy', `${product.kcalPerSachet} kcal per sachet`],
        ['Protein sources', 'Pea protein isolate, mung bean protein, whey protein concentrate'],
        ['Botanicals', 'Moringa, pumpkin seed, fenugreek, vijaysar'],
        ['Sweetener', 'Monk fruit (no added sugar, no artificial sweeteners)'],
        ['Probiotic', 'Bacillus coagulans (MTCC 5856), 1 billion CFU per serve'],
        ['Diet', 'Vegetarian · contains milk'],
        ['Allergens', site.footer.allergen],
      ] as [string, string][],
      howTitle: 'How to use',
      whenTitle: 'When to use',
    },
    delivery: {
      eyebrow: 'Ordering',
      titleLines: ['Pay securely,'],
      titleAccent: 'track every step.',
      items: [
        {
          title: 'Secure checkout',
          text: COD_ENABLED
            ? `Pay online with UPI, cards or netbanking through Razorpay and delivery is free — we never see or store your card details. Or pay cash on delivery for ${codFee} extra per order.`
            : 'Pay with UPI, cards or netbanking through Razorpay, and delivery is free. We never see or store your card details.',
        },
        {
          title: 'Invoice by email',
          text: 'Every order comes with an invoice, emailed to you as soon as your payment goes through.',
        },
        {
          title: 'Order updates',
          text: 'Every order gets a confirmation email with a link to follow its status and download the invoice.',
        },
      ],
      links: [
        { label: 'Track your order', href: '/track' },
        { label: 'Shipping policy', key: 'shipping' },
        { label: 'Refund & cancellation', key: 'refund' },
      ] as { label: string; href?: string; key?: 'shipping' | 'refund' }[],
    },
    faq: {
      id: 'faq',
      eyebrow: 'FAQs',
      titleLines: ['Questions,'],
      titleAccent: 'answered.',
      items: [
        {
          q: 'How many sachets are in a box?',
          a: `${SACHETS_PER_BOX} sachets of ${product.sachetGrams} g each (${product.netGrams.toLocaleString('en-IN')} g in total). Sachets are sold by the box, not individually.`,
        },
        {
          q: 'How do I make the shake?',
          a: 'Empty 1 sachet (approx. 36 g) into 200 ml water or milk, then shake well or use a blender to mix.',
        },
        {
          q: 'When should I have it?',
          a: 'After a workout, in the morning, or as a convenient snack. Don’t exceed the recommended daily usage.',
        },
        {
          q: 'Is it vegetarian?',
          a: 'Yes, it is 100% vegetarian. It contains milk (whey protein concentrate) and may contain traces of soy and nuts.',
        },
        {
          q: 'Does it contain sugar?',
          a: 'There is no added sugar and no artificial sweetener — it is sweetened with monk fruit. Each sachet has 1.3 g of total sugar from its ingredients.',
        },
        {
          q: 'Who can use it?',
          a: 'It is made for men and women. Pregnant or lactating women, and anyone with a food allergy or a medical condition, should consult a healthcare professional before use.',
        },
        {
          q: 'What does delivery cost?',
          a: COD_ENABLED
            ? `Nothing when you pay online — delivery is free on every prepaid order. For cash on delivery there is a flat ${codFee} charge per order. Enter your pincode on the Shop page or at checkout to check that we deliver to you.`
            : 'Nothing — delivery is free on every order. Enter your pincode on the Shop page or at checkout to check that we deliver to you.',
        },
        ...(COD_ENABLED
          ? [
              {
                q: 'Can I pay cash on delivery?',
                a: `Yes, where our courier collects cash. Choose “Cash on delivery” at checkout: a flat ${codFee} charge is added to the order (not per box), and you pay the full amount to the courier when your order arrives.`,
              },
            ]
          : []),
        {
          q: 'Will I get an invoice?',
          a: COD_ENABLED
            ? 'Yes. Every order gets an invoice by email once it is confirmed (once the payment goes through, or straight away for cash on delivery), and you can download it again from your order page.'
            : 'Yes. Every order gets an invoice by email once the payment goes through, and you can download it again from your order page.',
        },
        {
          q: 'How do I track my order?',
          a: 'Open Track order and sign in with the email you used at checkout: all your orders are there, no order number needed. The link in your confirmation email works too.',
        },
      ],
      more: { label: 'Still have a question? Contact us →', href: '/contact' },
    },
  },

  contact: {
    meta: {
      title: 'Contact VedikCare — We’re here to help',
      description:
        'Questions about your order, the product or a bulk purchase? Write to VedikCare and we’ll get back to you. Vedik Nutra (OPC) Pvt. Ltd., Surat, Gujarat.',
    },
    hero: {
      eyebrow: 'Contact us',
      titleLines: ['We’re here'],
      titleAccent: 'to help.',
      intro: 'Questions about an order, the product or buying in bulk? Send us a message and we’ll reply by email.',
    },
    channels: {
      email: 'Email us',
      person: 'Your contact',
      phone: 'Call or WhatsApp',
      address: 'Registered office',
      track: { title: 'Where’s my order?', text: 'Sign in with your email to see where your box is. No order number needed.', cta: 'Track order →' },
    },
    form: {
      title: 'Send us a message',
      note: 'We reply by email. Fields marked * are required.',
      labels: {
        name: 'Your name *',
        email: 'Email *',
        mobile: 'Mobile (optional)',
        topic: 'Topic *',
        orderNo: 'Order number (if it’s about an order)',
        message: 'Message *',
      },
      placeholders: { orderNo: 'e.g. VC-000321', message: 'How can we help?' },
      submit: 'Send message',
      sending: 'Sending…',
      successTitle: 'Message sent — thank you!',
      successText: 'We’ve received your message and will reply to your email soon.',
      another: 'Send another message',
    },
    help: {
      title: 'Quick help',
      links: [
        { label: 'Track your order', href: '/track' },
        { label: 'Product FAQs', href: '/shop#faq' },
        { label: 'Shipping policy', key: 'shipping' },
        { label: 'Refund & cancellation', key: 'refund' },
      ] as { label: string; href?: string; key?: 'shipping' | 'refund' }[],
    },
    company: {
      title: 'Company details',
    },
  },
}
