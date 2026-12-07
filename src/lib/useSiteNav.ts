import type { MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { scrollToHash } from '../animations'
import { HOME_PATH } from './paths'

/**
 * One link for the whole site:
 *  - "#section" on the homepage → Lenis smooth-scroll (as before)
 *  - "#section" on any other page → go to "/#section" (the homepage scrolls there)
 *  - "/path" → client-side route change
 *  - "#" placeholder → does nothing (no jump to top)
 *  - anything else (mailto:, https:) → normal link
 */
export function useSiteNav() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (e: MouseEvent, href: string) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    if (href === '#') {
      e.preventDefault()
      return
    }
    if (href.startsWith('#')) {
      e.preventDefault()
      if (pathname === HOME_PATH) scrollToHash(href)
      else navigate(`${HOME_PATH}${href}`)
      return
    }
    if (href.startsWith('/')) {
      e.preventDefault()
      navigate(href)
    }
  }
}
