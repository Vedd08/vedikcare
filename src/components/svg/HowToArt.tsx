import { useId } from 'react'

/** Simple 2D step illustrations (viewBox 160×160). Animated by HowToUse via data-* hooks. */

export function PourArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {/* generic sachet outline, tilted */}
      <g transform="rotate(-38 100 40)">
        <path d="M80 14h40v52H80z" fill="#FFFBF6" />
        <path d="M80 22h40" strokeDasharray="3 4" />
        <path d="M80 66h40" />
      </g>
      {/* powder stream */}
      <g data-powder fill="currentColor" stroke="none">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <circle key={i} cx={79 + (i % 3) * 2 - 2} cy={66} r={i % 2 ? 1.6 : 2.2} />
        ))}
      </g>
      {/* glass */}
      <path d="M52 96h56l-6 50H58z" />
      <path d="M55 116c8 3 17 3 25 0s17-3 25 0" />
      <ellipse cx="80" cy="150" rx="34" ry="3" stroke="none" fill="currentColor" opacity="0.08" />
    </svg>
  )
}

export function ShakeArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <g data-shaker>
        <path d="M60 52h40v82a8 8 0 0 1-8 8H68a8 8 0 0 1-8-8z" fill="#FFFBF6" />
        <path d="M63 38h34v14H63z" />
        <path d="M71 28h18v10H71z" />
        <path d="M60 86h40M60 100h12M60 114h12" />
      </g>
      <g data-shake-lines>
        <path d="M40 70c-5 8-5 18 0 26M30 64c-8 12-8 28 0 40" />
        <path d="M120 70c5 8 5 18 0 26M130 64c8 12 8 28 0 40" />
      </g>
      <ellipse cx="80" cy="150" rx="30" ry="3" stroke="none" fill="currentColor" opacity="0.08" />
    </svg>
  )
}

export function EnjoyArt({ className = '' }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  const glass = 'M50 40h60l-8 104H58z'
  return (
    <svg viewBox="0 0 160 160" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <defs>
        <clipPath id={`g${id}`}>
          <path d={glass} />
        </clipPath>
      </defs>
      <path d="M96 18 86 92" />
      <g clipPath={`url(#g${id})`}>
        <g data-liquid>
          <rect x="40" y="58" width="80" height="90" fill="#4A2416" stroke="none" />
          <path d="M40 58c10-5 20-5 30 0s20 5 30 0 15-4 20-2" stroke="#C9962B" strokeWidth="2" />
        </g>
      </g>
      <path d={glass} />
      <g data-bubbles fill="#F6EEE4" stroke="none">
        <circle cx="70" cy="120" r="2" />
        <circle cx="88" cy="108" r="1.6" />
        <circle cx="78" cy="132" r="1.4" />
      </g>
      <ellipse cx="80" cy="150" rx="30" ry="3" stroke="none" fill="currentColor" opacity="0.08" />
    </svg>
  )
}

/** Wavy connector arrows between steps. */
export function ConnectorH({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 60" fill="none" aria-hidden className={className}>
      <path data-connector-path pathLength={1} d="M4 40C40 6 80 6 104 30s64 26 88 0" stroke="#C9962B" strokeWidth="1.5" strokeLinecap="round" />
      <path data-connector-path pathLength={1} d="M184 22l8 8-11 3" stroke="#C9962B" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ConnectorV({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 110" fill="none" aria-hidden className={className}>
      <path data-connector-path pathLength={1} d="M30 4c-22 22 22 38 0 60s0 30 0 40" stroke="#C9962B" strokeWidth="1.5" strokeLinecap="round" />
      <path data-connector-path pathLength={1} d="M23 97l7 8 7-8" stroke="#C9962B" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
