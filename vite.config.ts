import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { assets, PRICE, site } from './src/content/site.ts'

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
        image: [url + assets.sachetFront.src, url + assets.box.src],
        brand: { '@type': 'Brand', name: site.brand.name },
        manufacturer: {
          '@type': 'Organization',
          name: site.company.manufacturedBy.name,
          address: site.company.manufacturedBy.address,
        },
        size: `${p.sachetsPerBox} sachets × ${p.sachetGrams} g (${p.netGrams} g)`,
        additionalProperty: [
          { '@type': 'PropertyValue', name: 'Protein per sachet', value: `${p.proteinPerSachet} g` },
          { '@type': 'PropertyValue', name: 'Added sugar', value: '0 g' },
          { '@type': 'PropertyValue', name: 'Diet', value: 'Vegetarian' },
          { '@type': 'PropertyValue', name: 'Flavour', value: p.flavour },
        ],
        offers: {
          '@type': 'Offer',
          price: PRICE.amount,
          priceCurrency: PRICE.currency,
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
        `<meta property="og:image" content="${url}${assets.ogImage.src}" />`,
        `<meta property="og:locale" content="${locale}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<link rel="preload" as="image" href="${assets.sachetFront.src}" fetchpriority="high" />`,
        `<script type="application/ld+json">${JSON.stringify(productLd).replace(/</g, '\\u003c')}</script>`,
      ]
      return html.replace('<!--SEO-->', tags.join('\n    '))
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), seoFromContent()],
})
