import { useState } from 'react'

type Props = {
  src: string
  alt: string
  /** CSS aspect-ratio, e.g. "11 / 16" */
  ratio: string
  /** Shown on the placeholder so the client knows which file goes here. */
  label: string
  priority?: boolean
  className?: string
  imgClassName?: string
  sizes?: string
}

/**
 * Loads an image from /public/assets. Until the file exists it renders a clearly
 * labelled placeholder at the same aspect ratio, so layout never shifts and the
 * real asset drops in with no code changes.
 */
export function AssetImage({ src, alt, ratio, label, priority, className = '', imgClassName = '', sizes }: Props) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={`asset-placeholder flex flex-col items-center justify-center gap-1.5 rounded-2xl p-3 text-center ${className}`}
        style={{ aspectRatio: ratio }}
      >
        <span className="text-[0.6rem] font-bold uppercase tracking-[0.22em] text-gold-ink">Placeholder</span>
        <span className="font-display text-sm leading-tight text-cocoa sm:text-base">{label}</span>
        <span className="max-w-full truncate font-mono text-[0.6rem] text-cocoa-soft">{src}</span>
        <span className="font-mono text-[0.6rem] text-cocoa-soft">{ratio.replace(/\s/g, '')}</span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      sizes={sizes}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
      onError={() => setFailed(true)}
      draggable={false}
      className={`block h-auto w-full object-contain ${className} ${imgClassName}`}
      style={{ aspectRatio: ratio }}
    />
  )
}
