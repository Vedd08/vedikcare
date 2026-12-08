import { useLayoutEffect } from 'react'
import { site } from '../../content/site'

/** Sets content="…" / href="…" on an existing head tag; returns a function that puts the old value back. */
function swap(selector: string, attr: 'content' | 'href', value: string) {
  const el = document.head.querySelector(selector)
  if (!el) return () => {}
  const before = el.getAttribute(attr)
  el.setAttribute(attr, value)
  return () => (before === null ? el.removeAttribute(attr) : el.setAttribute(attr, before))
}

/**
 * Title, description, canonical and Open Graph for a page. index.html carries the homepage's
 * tags (written at build time from site.ts); this updates them in place while the page is
 * shown and restores them when the visitor leaves, so there is only ever one of each.
 */
export function PageMeta({ title, description, path, type = 'website' }: { title: string; description: string; path: string; type?: 'website' | 'product' }) {
  useLayoutEffect(() => {
    const url = `${site.seo.siteUrl.replace(/\/$/, '')}${path}`
    const prevTitle = document.title
    document.title = title
    const undo = [
      swap('meta[name="description"]', 'content', description),
      swap('link[rel="canonical"]', 'href', url),
      swap('meta[property="og:url"]', 'content', url),
      swap('meta[property="og:title"]', 'content', title),
      swap('meta[property="og:description"]', 'content', description),
      swap('meta[property="og:type"]', 'content', type),
    ]
    return () => {
      document.title = prevTitle
      undo.forEach((u) => u())
    }
  }, [title, description, path, type])
  return null
}
