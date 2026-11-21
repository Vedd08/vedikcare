import type { ReactNode } from 'react'

/**
 * Hand-drawn style line illustrations for the ingredient cards (viewBox 120×120).
 * Every shape has pathLength={1} so it can be line-drawn in.
 */
const L = { pathLength: 1 } as const

const leafPairs = (pts: [number, number][], angle: number) =>
  pts.flatMap(([x, y], i) => [
    <ellipse key={`a${i}`} {...L} cx={x - 8} cy={y - 6} rx="7.5" ry="3.6" transform={`rotate(${angle - 70} ${x - 8} ${y - 6})`} />,
    <ellipse key={`b${i}`} {...L} cx={x + 6} cy={y + 8} rx="7.5" ry="3.6" transform={`rotate(${angle + 20} ${x + 6} ${y + 8})`} />,
  ])

const seed = (x: number, y: number, r: number, key: string) => (
  <g key={key} transform={`translate(${x} ${y}) rotate(${r})`}>
    <path {...L} d="M-14 0C-8-7 8-7 14 0 8 7-8 7-14 0Z" />
    <path {...L} d="M-10 0H10" />
  </g>
)

const art: Record<string, ReactNode> = {
  pea: (
    <>
      <path {...L} d="M16 80C30 52 60 36 102 33c-7 27-37 50-80 51-3 0-5-2-6-4Z" />
      <circle {...L} cx="40" cy="68" r="7.5" />
      <circle {...L} cx="57" cy="60" r="7.5" />
      <circle {...L} cx="74" cy="51" r="7" />
      <path {...L} d="M102 33c3-7 8-10 13-10" />
      <path {...L} d="M16 80c-5 5-6 12-2 18 3 4 8 3 9-1" />
    </>
  ),
  mung: (
    <>
      <ellipse {...L} cx="42" cy="58" rx="11" ry="7.5" transform="rotate(-25 42 58)" />
      <ellipse {...L} cx="66" cy="50" rx="11" ry="7.5" transform="rotate(15 66 50)" />
      <ellipse {...L} cx="56" cy="76" rx="11" ry="7.5" transform="rotate(-5 56 76)" />
      <ellipse {...L} cx="81" cy="72" rx="11" ry="7.5" transform="rotate(35 81 72)" />
      <ellipse {...L} cx="36" cy="86" rx="10" ry="7" transform="rotate(20 36 86)" />
      <path {...L} d="M39 57h6M63 50h6M53 76h6M78 71h6M33 86h6" />
      <path {...L} d="M20 100c24 6 56 6 82-2" />
    </>
  ),
  milk: (
    <>
      <path {...L} d="M48 20h24v10l8 13v53a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6V43l8-13Z" />
      <path {...L} d="M48 30h24" />
      <path {...L} d="M40 58c8 4 16 4 20 0s14-4 20 0" />
      <path {...L} d="M96 66c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15Z" />
    </>
  ),
  moringa: (
    <>
      <path {...L} d="M18 104C38 82 66 52 102 18" />
      {leafPairs(
        [
          [34, 86],
          [48, 71],
          [62, 56],
          [76, 42],
          [90, 29],
        ],
        -45,
      )}
    </>
  ),
  fenugreek: (
    <>
      <path {...L} d="M54 106c2-18 4-36 6-56" />
      <path {...L} d="M60 50c-6-10-6-24 0-32 6 8 6 22 0 32Z" />
      <path {...L} d="M59 54c-11-1-22-8-26-17 10 0 21 6 26 17Z" />
      <path {...L} d="M61 54c11-1 22-8 26-17-10 0-21 6-26 17Z" />
      <path {...L} d="M60 22v24M44 41l14 11M76 41 62 52" />
      <rect {...L} x="84" y="88" width="10" height="7" rx="2.5" transform="rotate(-20 89 91)" />
      <rect {...L} x="96" y="80" width="10" height="7" rx="2.5" transform="rotate(25 101 83)" />
      <rect {...L} x="94" y="96" width="10" height="7" rx="2.5" transform="rotate(5 99 99)" />
    </>
  ),
  vijaysar: (
    <>
      <ellipse {...L} cx="38" cy="60" rx="17" ry="27" />
      <ellipse {...L} cx="38" cy="60" rx="10.5" ry="17" />
      <ellipse {...L} cx="38" cy="60" rx="4" ry="7" />
      <path {...L} d="M38 33h52c9 0 16 12 16 27s-7 27-16 27H38" />
      <path {...L} d="M60 40c6 2 14 1 22-1M64 76c8 2 16 2 26-1M56 58h18" />
    </>
  ),
  cumin: (
    <>
      {seed(44, 46, -30, 'c1')}
      {seed(74, 54, 20, 'c2')}
      {seed(52, 76, 10, 'c3')}
      {seed(82, 84, -40, 'c4')}
      <path {...L} d="M30 46c-6-4-8-10-6-16M88 54c6-2 10-8 10-14" />
    </>
  ),
  ajwain: (
    <>
      <path {...L} d="M60 64V20" />
      <path {...L} d="M60 64 36 34M60 64l-10-34M60 64l10-34M60 64l24-30" />
      <circle {...L} cx="36" cy="32" r="3" />
      <circle {...L} cx="50" cy="28" r="3" />
      <circle {...L} cx="70" cy="28" r="3" />
      <circle {...L} cx="84" cy="32" r="3" />
      <circle {...L} cx="60" cy="18" r="3" />
      <ellipse {...L} cx="38" cy="92" rx="6" ry="4.5" transform="rotate(-20 38 92)" />
      <ellipse {...L} cx="56" cy="98" rx="6" ry="4.5" transform="rotate(15 56 98)" />
      <ellipse {...L} cx="74" cy="90" rx="6" ry="4.5" transform="rotate(-10 74 90)" />
      <ellipse {...L} cx="88" cy="100" rx="6" ry="4.5" transform="rotate(30 88 100)" />
      <path {...L} d="M60 64v14" />
    </>
  ),
  pumpkin: (
    <>
      <path {...L} d="M60 16c18 13 29 36 27 58-2 18-13 30-27 30S35 92 33 74c-2-22 9-45 27-58Z" />
      <path {...L} d="M60 26c13 11 20 30 18 48-1 13-8 22-18 22s-17-9-18-22c-2-18 5-37 18-48Z" />
      <path {...L} d="M60 16v8" />
    </>
  ),
  probiotic: (
    <>
      <circle {...L} cx="60" cy="60" r="46" />
      <path {...L} d="M32 52a6 6 0 0 1 6-6h18a6 6 0 0 1 0 12H38a6 6 0 0 1-6-6Z" />
      <path {...L} d="M58 78a6 6 0 0 1 6-6h16a6 6 0 0 1 0 12H64a6 6 0 0 1-6-6Z" />
      <path {...L} d="M66 36a6 6 0 0 1 6-6h8a6 6 0 0 1 0 12h-8a6 6 0 0 1-6-6Z" transform="rotate(30 76 36)" />
      <path {...L} d="M30 78a5 5 0 0 1 5-5h8a5 5 0 0 1 0 10h-8a5 5 0 0 1-5-5Z" transform="rotate(-25 39 78)" />
      <circle {...L} cx="88" cy="58" r="3" />
      <circle {...L} cx="48" cy="94" r="2.5" />
    </>
  ),
  monk: (
    <>
      <circle {...L} cx="56" cy="68" r="31" />
      <path {...L} d="M56 37c-11 10-11 52 0 62M56 37c11 10 11 52 0 62M28 58c18 6 38 6 56 0" />
      <path {...L} d="M56 37v-9" />
      <path {...L} d="M56 30c8-12 22-15 32-10-6 10-21 14-32 10Z" />
    </>
  ),
  cocoa: (
    <>
      <path {...L} d="M56 12c21 10 31 39 26 64-4 18-13 30-26 30S34 94 30 76c-5-25 5-54 26-64Z" />
      <path {...L} d="M56 12v94M45 19c-8 24-8 62 0 84M67 19c8 24 8 62 0 84" />
      <ellipse {...L} cx="96" cy="96" rx="11" ry="7.5" transform="rotate(-25 96 96)" />
      <path {...L} d="M88 99c5-2 11-5 16-8" />
    </>
  ),
}

export function IngredientArt({ name, className = '' }: { name: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      {art[name]}
    </svg>
  )
}
