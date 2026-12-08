import type { AnchorHTMLAttributes } from 'react'
import { useLocation } from 'react-router'
import { HOME_PATH } from '../../lib/paths'
import { useSiteNav } from '../../lib/useSiteNav'

/**
 * Route-aware <a> — see useSiteNav for the rules. Links to the page being shown get
 * aria-current="page".
 */
export function SiteLink({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const go = useSiteNav()
  const { pathname } = useLocation()
  // Off the homepage, "#x" must point at "/#x" so it also works when opened in a new tab
  // ("#top" is on every page).
  const resolved = href.startsWith('#') && href.length > 1 && href !== '#top' && pathname !== HOME_PATH ? `${HOME_PATH}${href}` : href
  const current = href === pathname ? 'page' : undefined
  return (
    <a
      href={resolved}
      aria-current={current}
      onClick={(e) => {
        onClick?.(e)
        go(e, href)
      }}
      {...rest}
    />
  )
}
