import { useCallback, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { scrollToHash } from '../animations'
import { HOME_PATH } from './paths'

/** True when "#id" points at an element on the page being shown. */
const onThisPage = (hash: string) => {
  try {
    return hash.length > 1 && !!document.querySelector(hash)
  } catch {
    return false
  }
}

/**
 * Go to a site href without an event (menus that close first, then navigate):
 *  - "#section" present on this page → smooth-scroll (Lenis on the homepage, native elsewhere)
 *  - "#section" not on this page → "/#section" (the homepage scrolls there)
 *  - "/path" or "/path#section" → client-side route change
 *  - "#" placeholder → nothing
 */
export function useGo() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return useCallback(
    (href: string) => {
      if (href === '#') return
      if (href.startsWith('#')) {
        if (pathname === HOME_PATH || onThisPage(href)) scrollToHash(href)
        else navigate(`${HOME_PATH}${href}`)
        return
      }
      navigate(href)
    },
    [navigate, pathname],
  )
}

/**
 * One link handler for the whole site (see useGo for the rules). Anything that isn't "#…" or
 * "/…" (mailto:, https:) and modified clicks (new tab) are left to the browser.
 */
export function useSiteNav() {
  const go = useGo()
  return (e: MouseEvent, href: string) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    if (!href.startsWith('#') && !href.startsWith('/')) return
    e.preventDefault()
    go(href)
  }
}
