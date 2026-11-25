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
          url: url + '/#shop',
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
        `<link rel="preload" as="image" href="${assets.sachetTornBody}" fetchpriority="high" media="(min-width: 768px)" />`,
        `<script type="application/ld+json">${JSON.stringify(productLd).replace(/</g, '\\u003c')}</script>`,
      ]
      return html.replace('<!--SEO-->', tags.join('\n    '))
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

export default defineConfig(({ mode }) => {
  // One shipping value for the whole app: the server reads SHIPPING_PAISE at runtime,
  // the browser gets the same value baked in at build time (changing it needs a redeploy).
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [guardDesignSource(), react(), tailwindcss(), seoFromContent(), devApi()],
    define: {
      __SHIPPING_PAISE__: JSON.stringify(env.SHIPPING_PAISE ?? ''),
      // WhatsApp copy is shown only when the WhatsApp Business API is connected.
      __WHATSAPP_ENABLED__: JSON.stringify(env.WHATSAPP_ENABLED === 'true'),
    },
  }
})
