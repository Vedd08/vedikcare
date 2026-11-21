import { useId } from 'react'

/** Gold badge with text running around a circle; the ring rotates slowly (CSS). */
export function CircularText({ text, center, className = '' }: { text: string; center: string; className?: string }) {
  const id = useId().replace(/:/g, '')
  const r = 74
  const circumference = 2 * Math.PI * r
  return (
    <div className={`relative aspect-square ${className}`} aria-hidden>
      <div className="absolute inset-0 rounded-full bg-gold shadow-[0_20px_40px_-18px_rgba(43,20,11,0.55)]" />
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full animate-spin-slow">
        <defs>
          <path id={id} d={`M100,100 m-${r},0 a${r},${r} 0 1,1 ${r * 2},0 a${r},${r} 0 1,1 -${r * 2},0`} />
        </defs>
        <text className="fill-cocoa-deep font-sans text-[15px] font-bold" letterSpacing="2">
          <textPath href={`#${id}`} textLength={circumference - 4} lengthAdjust="spacing">
            {text.repeat(2)}
          </textPath>
        </text>
      </svg>
      <div className="absolute inset-[30%] grid place-items-center rounded-full border border-cocoa-deep/25">
        <span className="font-display text-[clamp(1rem,2.2vw,1.6rem)] font-semibold italic text-cocoa-deep">
          {center}
        </span>
      </div>
    </div>
  )
}
