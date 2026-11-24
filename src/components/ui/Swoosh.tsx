import type { CSSProperties } from 'react'

/** The gold swoosh under every heading. Draws in via `.is-in .swoosh` (or `animate` for the hero). */
export function Swoosh({
  width = 230,
  height = 26,
  className = '',
  style,
}: {
  width?: number
  height?: number
  className?: string
  style?: CSSProperties
}) {
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox="0 0 230 26"
      className={`swoosh block ${className}`}
      style={style}
    >
      <path d="M2 18 C 60 4, 150 2, 228 14" fill="none" stroke="#C9962B" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  )
}
