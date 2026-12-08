import type { CSSProperties } from 'react'
import { Swoosh } from './Swoosh'

type Props = {
  id: string
  eyebrow: string
  lines: string[]
  /** Last line, set in italic choc-accent (or `accentClass`). */
  accent?: string
  align?: 'left' | 'center'
  tone?: 'light' | 'dark'
  /** Tailwind size/leading classes for the h2. */
  sizeClass?: string
  className?: string
  /** h1 when the section opens a page (the Shop page), else h2. */
  as?: 'h1' | 'h2'
}

/**
 * Eyebrow + heading (h2, or h1 via `as`) with masked line-rise (+100ms per line) + gold swoosh draw.
 * Animates when an ancestor section gets `.is-in` (useSectionReveal).
 */
export function SectionHeading({
  id,
  eyebrow,
  lines,
  accent,
  align = 'left',
  tone = 'light',
  sizeClass = 'text-[clamp(38px,4vw,60px)] leading-[1.06]',
  className = '',
  as: Tag = 'h2',
}: Props) {
  const dark = tone === 'dark'
  const all = accent ? [...lines, accent] : lines
  return (
    <div className={`flex flex-col ${align === 'center' ? 'items-center text-center' : 'items-start'} ${className}`}>
      <p data-reveal="up" className={`eyebrow mb-3.5 ${dark ? 'text-gold-light' : 'text-gold-text'}`}>
        {eyebrow}
      </p>
      <Tag id={id} className={`m-0 font-display font-extrabold ${sizeClass} ${dark ? 'text-[#FFF3DA]' : 'text-ink'}`}>
        {all.map((line, i) => {
          const isAccent = accent !== undefined && i === all.length - 1
          return (
            <span key={i} className="mask-line">
              <span
                style={{ '--d': `${i * 0.1}s` } as CSSProperties}
                className={isAccent ? `italic ${dark ? 'text-[#E3B07A]' : 'text-choc-accent'}` : undefined}
              >
                {line}
              </span>
            </span>
          )
        })}
      </Tag>
      <Swoosh className={`mt-2 ${align === 'center' ? 'mx-auto' : ''}`} />
    </div>
  )
}
