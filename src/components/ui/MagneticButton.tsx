import { useRef, type MouseEvent, type ReactNode } from 'react'
import { scrollToHash, useMagnetic } from '../../animations'

type Variant = 'solid' | 'outline' | 'gold' | 'cream' | 'ghost-light'
type Size = 'sm' | 'md' | 'lg'

type Props = {
  children: ReactNode
  href?: string
  onClick?: () => void
  variant?: Variant
  size?: Size
  className?: string
  type?: 'button' | 'submit'
  ariaLabel?: string
  icon?: boolean
}

const variants: Record<Variant, string> = {
  solid: 'bg-cocoa text-cream hover:bg-cocoa-deep',
  outline: 'border border-cocoa/30 text-cocoa hover:border-cocoa',
  gold: 'bg-gold text-cocoa-deep hover:bg-gold-light',
  cream: 'bg-cream text-cocoa-deep hover:bg-warm',
  'ghost-light': 'border border-cream/30 text-cream hover:border-cream',
}

const sizes: Record<Size, string> = {
  sm: 'h-10 px-5 text-[0.8rem]',
  md: 'h-13 px-7 text-sm',
  lg: 'h-15 px-9 text-[0.95rem]',
}

/** Pill button / link with a layered magnetic hover (desktop only). */
export function MagneticButton({
  children,
  href,
  onClick,
  variant = 'solid',
  size = 'md',
  className = '',
  type = 'button',
  ariaLabel,
  icon = false,
}: Props) {
  const ref = useRef<HTMLAnchorElement & HTMLButtonElement>(null)
  useMagnetic(ref, 0.3)

  const cls = `group relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold tracking-wide transition-colors duration-300 ${variants[variant]} ${sizes[size]} ${className}`
  const inner = (
    <span data-magnetic-inner className="relative inline-flex items-center gap-2">
      {children}
      {icon && (
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="size-3.5 transition-transform duration-500 ease-expo-out group-hover:translate-x-1"
        >
          <path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      )}
    </span>
  )

  if (href) {
    const handle = (e: MouseEvent) => {
      onClick?.()
      if (href.startsWith('#') && href.length > 1) {
        e.preventDefault()
        scrollToHash(href)
      }
    }
    return (
      <a ref={ref} href={href} onClick={handle} className={cls} aria-label={ariaLabel}>
        {inner}
      </a>
    )
  }
  return (
    <button ref={ref} type={type} onClick={onClick} className={cls} aria-label={ariaLabel}>
      {inner}
    </button>
  )
}
