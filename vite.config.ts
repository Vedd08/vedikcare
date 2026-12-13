import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { devApi } from './server/dev-api.ts'
import { assets, CURRENCY, paiseToDecimal, PRICE_PAISE, site } from './src/content/site.ts'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Injects title, meta, Open Graph and Product JSON-LD from src/content/site.ts. */
function seoFromContent(): Plugin {
  return {
    name: 'vedikcare-seo',
    transformIndexHtml(html) {
      const url = site.seo.siteUrl.replace(/\/$/, '')
      const { title, description, locale } = site.seo
      const p = site.product
      const productLd = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: p.fullName,
        description,
        image: [url + assets.sachetFront, url + assets.ogImage],
        brand: { '@type': 'Brand', name: site.brand.name },
        manufacturer: {
          '@type': 'Organization',
          name: site.company.manufacturedBy.name,
          address: site.company.manufacturedBy.address,
        },
        size: `${p.sachetsPerBox} sachets × ${p.sachetGrams} g (${p.netGrams} g)`,
        additionalProperty: [
          { '@type': 'PropertyValue', name: 'Protein per sachet', value: `${p.proteinPerSachet} g` },
          { '@type': 'PropertyValue', name: 'Energy per sachet', value: `${p.kcalPerSachet} kcal` },
          { '@type': 'PropertyValue', name: 'Added sugar', value: '0 g' },
          { '@type': 'PropertyValue', name: 'Probiotic', value: 'Bacillus coagulans (MTCC 5856), 1 billion CFU per serving' },
          { '@type': 'PropertyValue', name: 'Diet', value: 'Vegetarian' },
          { '@type': 'PropertyValue', name: 'Flavour', value: 'Chocolate' },
        ],
        offers: {
          '@type': 'Offer',
          price: paiseToDecimal(PRICE_PAISE),
          priceCurrency: CURRENCY,
          url: url + '/shop',
          seller: { '@type': 'Organization', name: site.company.marketedBy.name },
        },
      }
      const tags = [
        `<title>${esc(title)}</title>`,
        `<meta name="description" content="${esc(description)}" />`,
        `<link rel="canonical" href="${url}/" />`,
        `<meta property="og:type" content="product" />`,
        `<meta property="og:site_name" content="${esc(site.brand.name)}" />`,
        `<meta property="og:title" content="${esc(title)}" />`,
        `<meta property="og:description" content="${esc(description)}" />`,
        `<meta property="og:url" content="${url}/" />`,
        `<meta property="og:image" content="${url}${assets.ogImage}" />`,
        `<meta property="og:locale" content="${locale}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<script type="application/ld+json">${JSON.stringify(productLd).replace(/</g, '\\u003c')}</script>`,
      ]
      return html.replace('<!--SEO-->', tags.join('\n    '))
    },
    // robots.txt + sitemap.xml with the production domain (public pages only; policy pages join once written).
    generateBundle() {
      const url = site.seo.siteUrl.replace(/\/$/, '')
      const pages = ['/', '/shop', '/about', site.policies.contact, site.policies.shipping, site.policies.refund, site.policies.privacy, site.policies.terms]
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /checkout\nDisallow: /order/\nDisallow: /api/\n\nSitemap: ${url}/sitemap.xml\n`,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${url}${p}</loc></url>`).join('\n')}\n</urlset>\n`,
      })
    },
  }
}

/** design-source/ holds prototypes, PDFs and video — fail the build if anything imports from it. */
function guardDesignSource(): Plugin {
  return {
    name: 'vedikcare-guard-design-source',
    enforce: 'pre',
    load(id) {
      if (id.replace(/\\/g, '/').includes('/design-source/')) {
        throw new Error(`design-source/ must never be bundled (imported: ${id})`)
      }
    },
  }
}

/**
 * The browser's Supabase settings (admin sign-in): the project URL and its public anon /
 * publishable key. Both are public by design (RLS is on with no policies, so the key alone
 * reads nothing). Accepts the names Vercel's Supabase integration creates under any of the
 * usual prefixes, so the prefix chosen at install time doesn't matter.
 * Never the service-role / secret key: the build fails if one ends up here.
 */
function supabasePublic(env: Record<string, string>) {
  const first = (names: string[]) => names.map((n) => env[n]?.trim()).find(Boolean) ?? ''
  const url = first(['VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL'])
  const key = first([
    'VITE_SUPABASE_ANON_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_ANON_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
  ])
  let role = ''
  try {
    role = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role ?? ''
  } catch {
    // Not a JWT (new-style sb_publishable_ keys aren't).
  }
  if (key.startsWith('sb_secret_') || role === 'service_role' || (key && key === env.SUPABASE_SERVICE_ROLE_KEY?.trim())) {
    throw new Error('The Supabase key for the browser is a secret / service-role key. Use the anon (publishable) key.')
  }
  return { url, key }
}

export default defineConfig(({ mode }) => {
  // Feature switches baked into the browser build (the server reads the same env values at
  // runtime; changing one needs a redeploy).
  const env = loadEnv(mode, process.cwd(), '')
  const supabase = supabasePublic(env)
  return {
    plugins: [guardDesignSource(), react(), tailwindcss(), seoFromContent(), devApi()],
    define: {
      // Live Shadowfax rates: on when the server has what it needs (server/shadowfax.ts). Only this
      // yes/no reaches the browser, never the token.
      __LIVE_SHIPPING__: JSON.stringify(!!(env.SHADOWFAX_TOKEN?.trim() && env.SHADOWFAX_PICKUP_PINCODE?.trim())),
      // WhatsApp copy is shown only when the WhatsApp Business API is connected.
      __WHATSAPP_ENABLED__: JSON.stringify(env.WHATSAPP_ENABLED === 'true'),
      // Cash on delivery: on unless COD_ENABLED=false (same rule as server/config.ts).
      __COD_ENABLED__: JSON.stringify(env.COD_ENABLED?.trim().toLowerCase() !== 'false'),
      // Real payments: the admin drops its TEST MODE strip (the server hides test orders itself).
      __PAYMENTS_LIVE__: JSON.stringify(env.PAYMENTS_MODE?.trim().toLowerCase() === 'live'),
      // GST_REGISTERED=false (no GSTIN): plain invoices, Gujarat-only delivery (server/config.ts).
      __GST_REGISTERED__: JSON.stringify(env.GST_REGISTERED?.trim().toLowerCase() !== 'false'),
      __SUPABASE_URL__: JSON.stringify(supabase.url),
      __SUPABASE_ANON_KEY__: JSON.stringify(supabase.key),
    },
  }
})
