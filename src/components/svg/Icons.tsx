import type { ReactNode } from 'react'

/**
 * Thin line icons. Every shape carries pathLength={1} so any icon can "draw itself"
 * by animating stroke-dashoffset 1 → 0 (see hideStrokes in src/animations/gsap.ts).
 * Shapes tagged with className "ico-a"/"ico-b" get hover micro-animations where used.
 */
const L = { pathLength: 1 } as const

const icons: Record<string, ReactNode> = {
  measure: (
    <>
      <path {...L} d="M15 7h18l1 4v26l-1 4H15l-1-4V11z" />
      <path {...L} d="M14 13h20" />
      <path {...L} className="ico-a" d="M19 26l4 4 8-8" />
    </>
  ),
  carry: (
    <>
      <path {...L} d="M10 18h28l-2.5 22h-23z" />
      <path {...L} className="ico-a" d="M18 18v-3a6 6 0 0 1 12 0v3" />
      <path {...L} d="M18 27h12" />
    </>
  ),
  shield: (
    <>
      <path {...L} d="M24 6l14 5v11c0 9-6 16-14 20C16 38 10 31 10 22V11z" />
      <path {...L} className="ico-a" d="M18 23l4.5 4.5L31 19" />
    </>
  ),
  portion: (
    <>
      <circle {...L} cx="24" cy="24" r="16" />
      <path {...L} className="ico-a" d="M24 8v16h16" />
      <circle {...L} cx="24" cy="24" r="2" />
    </>
  ),
  quick: (
    <>
      <circle {...L} cx="24" cy="27" r="14" />
      <path {...L} className="ico-a" d="M24 27v-7" />
      <path {...L} d="M20 7h8M24 7v6M35 14l2.5-2.5" />
    </>
  ),
  muscle: (
    <>
      <path {...L} d="M37 30A14 14 0 1 1 34 13.5" />
      <path {...L} d="M35 7v7h-7" />
      <path {...L} className="ico-a" d="M17 24h14M19 20v8M29 20v8" />
    </>
  ),
  gut: (
    <>
      <path {...L} d="M20 7v7c0 4-8 5-8 14 0 7 5.5 13 13 13s12-5 12-11c0-5-3.5-8-7.5-8s-6 2.5-6 6" />
      <path {...L} className="ico-a" d="M30 13c3-3 7-2 8 1-3 1-6 1-8-1z" />
    </>
  ),
  soluble: (
    <>
      <path {...L} d="M13 9h22l-3 31H16z" />
      <path {...L} className="ico-a" d="M17 22c2.5-2 5 2 7.5 0s5 2 7.5 0" />
      <circle {...L} cx="21" cy="31" r="1.6" />
      <circle {...L} cx="27" cy="34" r="1.2" />
    </>
  ),
  probiotic: (
    <>
      <path {...L} d="M11 19a4 4 0 0 1 4-4h10a4 4 0 0 1 0 8H15a4 4 0 0 1-4-4z" />
      <path {...L} className="ico-a" d="M21 32a4 4 0 0 1 4-4h8a4 4 0 0 1 0 8h-8a4 4 0 0 1-4-4z" />
      <circle {...L} cx="36" cy="16" r="2.5" />
      <circle {...L} cx="13" cy="33" r="2" />
    </>
  ),
  people: (
    <>
      <circle {...L} className="ico-a" cx="17" cy="16" r="5" />
      <path {...L} className="ico-a" d="M8 38v-3a9 9 0 0 1 18 0v3" />
      <circle {...L} className="ico-b" cx="32" cy="18" r="4.5" />
      <path {...L} className="ico-b" d="M27 30.5A8 8 0 0 1 40 35v3" />
    </>
  ),
  drop: (
    <>
      <path {...L} className="ico-a" d="M24 7c6 8 11 14 11 20a11 11 0 0 1-22 0c0-6 5-12 11-20z" />
      <path {...L} d="M17 29h14" />
      <path {...L} d="M19 34h10" />
    </>
  ),
  sun: (
    <>
      <circle {...L} cx="24" cy="24" r="7.5" />
      <path
        {...L}
        className="ico-a"
        d="M24 7v5M24 36v5M7 24h5M36 24h5M12 12l3.5 3.5M32.5 32.5 36 36M12 36l3.5-3.5M32.5 15.5 36 12"
      />
    </>
  ),
  scoop: (
    <>
      <path {...L} d="M8 27h22a11 11 0 0 1-22 0z" />
      <path {...L} d="M30 27l10-12" />
      <path {...L} className="ico-a" d="M14 21c0-3 3-3 3-6M20 21c0-3 3-3 3-6" />
    </>
  ),
}

export type IconName = keyof typeof icons

export function Icon({ name, className = '', strokeWidth = 1.4 }: { name: string; className?: string; strokeWidth?: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      {icons[name]}
    </svg>
  )
}
