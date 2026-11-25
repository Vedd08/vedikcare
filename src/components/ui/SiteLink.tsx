import type { AnchorHTMLAttributes } from 'react'
import { useLocation } from 'react-router'
import { useSiteNav } from '../../lib/useSiteNav'

/** Route-aware <a> — see useSiteNav for the rules. */
export function SiteLink({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const go = useSiteNav()
  const { pathname } = useLocation()
  // Off the homepage, "#x" must point at "/#x" so it also works when opened in a new tab.
  const resolved = href.startsWith('#') && href.length > 1 && pathname !== '/' ? `/${href}` : href
  return (
    <a
      href={resolved}
      onClick={(e) => {
        onClick?.(e)
        go(e, href)
      }}
      {...rest}
    />
  )
}
