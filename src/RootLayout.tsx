import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { markFirstPaintSoon } from './animations'
import { MetaPixel } from './components/layout/MetaPixel'
import { WhatsAppButton } from './components/layout/WhatsAppButton'
import { HOME_PATH } from './lib/paths'
import { useUi } from './store/ui'

const CartDrawer = lazy(() => import('./components/cart/CartDrawer'))

// We restore scroll ourselves (the homepage needs its ScrollTriggers rebuilt first).
if (typeof history !== 'undefined' && 'scrollRestoration' in history) history.scrollRestoration = 'manual'

/** App shell: route effects + the cart drawer (code-split, loaded on first open or when idle). */
export function RootLayout() {
  const { pathname } = useLocation()
  const drawerReady = useUi((s) => s.cartEverOpened)
  const closeCart = useUi((s) => s.closeCart)

  useEffect(markFirstPaintSoon, [])

  // New page → top of the page, cart closed. (The homepage handles its own scroll.)
  useLayoutEffect(() => {
    closeCart()
    if (pathname !== HOME_PATH) window.scrollTo(0, 0)
  }, [pathname, closeCart])

  // The drawer mounts the first time it's opened; prefetch its code when the browser is idle.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 2500))
    idle(() => void import('./components/cart/CartDrawer'))
  }, [])

  return (
    <>
      <Outlet />
      <WhatsAppButton />
      <MetaPixel />
      {drawerReady && (
        <Suspense fallback={null}>
          <CartDrawer />
        </Suspense>
      )}
    </>
  )
}
