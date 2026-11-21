import { useState } from 'react'
import { assets, site } from '../../content/site'

/**
 * Renders /public/assets/logo.png. Until the client's logo file arrives, a plain
 * serif text wordmark stands in (the real logo is never redrawn).
 */
export function Logo({ className = '', tone = 'dark' }: { className?: string; tone?: 'dark' | 'light' }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <span
        className={`font-display text-[1.6rem] font-semibold leading-none tracking-tight ${tone === 'light' ? 'text-cream' : 'text-cocoa'} ${className}`}
        title="Logo placeholder — add /public/assets/logo.png"
      >
        {site.brand.name}
      </span>
    )
  }
  return (
    <img
      src={assets.logo.src}
      alt={site.brand.name}
      onError={() => setFailed(true)}
      className={`block h-10 w-auto ${className}`}
      draggable={false}
    />
  )
}
