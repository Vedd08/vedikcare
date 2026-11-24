import type { AnchorHTMLAttributes, ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react'
import { scrollToHash } from '../../animations'

type Variant = 'primary' | 'secondary'
type Size = 'md' | 'sm'

const base =
  'inline-flex items-center justify-center whitespace-nowrap rounded-full font-sans font-bold no-underline transition-[background-color,color,box-shadow,transform] duration-300 active:scale-[0.98]'
const variants: Record<Variant, string> = {
  primary: 'bg-brown text-btn-text hover:bg-cocoa-deep',
  secondary: 'border-2 border-brown text-brown hover:bg-brown hover:text-btn-text',
}
const sizes: Record<Size, Record<Variant, string>> = {
  md: { primary: 'px-[30px] py-[17px] text-base', secondary: 'px-7 py-[15px] text-base' },
  sm: { primary: 'px-6 py-[13px] text-sm', secondary: 'px-[22px] py-[11px] text-sm' },
}

const buttonClass =(variant: Variant = 'primary', size: Size = 'md', extra = '') =>
  `${base} ${variants[variant]} ${sizes[size][variant]} ${extra}`

type Common = { variant?: Variant; size?: Size; className?: string; children: ReactNode }

/** Pill link. In-page hashes smooth-scroll via Lenis and move focus. */
export function ButtonLink({
  variant,
  size,
  className,
  href,
  onClick,
  ...rest
}: Common & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (!e.defaultPrevented && href.startsWith('#')) {
      e.preventDefault()
      scrollToHash(href)
    }
  }
  return <a href={href} onClick={handle} className={buttonClass(variant, size, className)} {...rest} />
}

/** Pill button for actions. */
export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...rest
}: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClass(variant, size, `cursor-pointer ${className ?? ''}`)} {...rest} />
}
