type P = { className?: string }

/** Concentric thin gold rings (one dashed). */
export function GoldRings({ className = '' }: P) {
  return (
    <svg viewBox="0 0 400 400" fill="none" aria-hidden className={className}>
      <circle cx="200" cy="200" r="198" stroke="currentColor" strokeWidth="1" />
      <circle cx="200" cy="200" r="168" stroke="currentColor" strokeWidth="1" strokeDasharray="2 7" />
      <circle cx="200" cy="200" r="132" stroke="currentColor" strokeWidth="0.75" opacity="0.6" />
    </svg>
  )
}

/** Loose cocoa swirl line. */
export function CocoaSwirl({ className = '' }: P) {
  return (
    <svg viewBox="0 0 600 300" fill="none" aria-hidden className={className}>
      <path
        pathLength={1}
        d="M10 230c60-90 150-130 230-90s80 120 10 120-90-90-10-150 210-80 300-10 60 120 50 140"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Simple leaf outline. */
export function LeafLine({ className = '' }: P) {
  return (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden className={className}>
      <path
        pathLength={1}
        d="M20 100C20 50 55 18 104 16c-2 50-34 86-84 84Z M20 100 74 46"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** FSSAI-style vegetarian mark: green square with a green dot. */
export function VegMark({ className = '' }: P) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={className}>
      <rect x="1" y="1" width="18" height="18" rx="2" fill="none" stroke="#2F6B2E" strokeWidth="2" />
      <circle cx="10" cy="10" r="5" fill="#2F6B2E" />
    </svg>
  )
}
