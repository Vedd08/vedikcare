import type { ReactNode } from 'react'

/** Small spaced-out uppercase label with a thin gold rule. */
export function Eyebrow({
  children,
  tone = 'light',
  className = '',
}: {
  children: ReactNode
  tone?: 'light' | 'dark'
  className?: string
}) {
  return (
    <p className={`eyebrow flex items-center gap-3 ${tone === 'dark' ? 'text-gold' : 'text-gold-ink'} ${className}`}>
      <span aria-hidden className="h-px w-8 bg-gold" />
      {children}
    </p>
  )
}
