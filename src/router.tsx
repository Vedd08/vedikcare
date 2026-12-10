import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { privacy } from './content/legal'
import { site } from './content/site'
import { HomePage } from './pages/HomePage'
import { RootLayout } from './RootLayout'

const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage'))
const LegalPage = lazy(() => import('./pages/LegalPage'))
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'))
const OrderStatusPage = lazy(() => import('./pages/OrderStatusPage'))
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const ShopPage = lazy(() => import('./pages/ShopPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const AdminShell = lazy(() => import('./pages/admin/AdminShell'))
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'))
const AdminCoupons = lazy(() => import('./pages/admin/AdminCoupons'))
const AdminOffers = lazy(() => import('./pages/admin/AdminOffers'))
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'))

const lazyEl = (el: ReactNode) => <Suspense fallback={null}>{el}</Suspense>

const policyNote = 'This page is being prepared and will be published before the store goes live.'

/** A code-split placeholder page (replaced by the real page in its build step). */
const placeholder = (title: string, note: string) => (
  <Suspense fallback={null}>
    <PlaceholderPage title={title} note={note} />
  </Suspense>
)

/**
 * Old addresses (the sales-page experiment used "/" and moved the homepage to "/home") →
 * the homepage. Keeps ?utm_… and #section so shared links still work.
 */
/** /admin?order=… (links in older admin emails) → /admin/orders?order=…; otherwise the dashboard. */
function AdminIndex() {
  const { search } = useLocation()
  if (new URLSearchParams(search).has('order')) return <Navigate to={{ pathname: '/admin/orders', search }} replace />
  return lazyEl(<AdminDashboard />)
}

function ToHome() {
  const { hash, search } = useLocation()
  return <Navigate to={{ pathname: '/', search, hash }} replace />
}

/**
 * Routes (declarative mode — we don't use loaders/actions, and it keeps the router
 * small). The homepage is in the main bundle; every other page is code-split so the
 * homepage's load (and Lighthouse score) doesn't grow.
 * The sales page (src/pages/SalesPage.tsx) is off the site for now: not routed, not bundled.
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<RootLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={lazyEl(<AboutPage />)} />
          <Route path="/shop" element={lazyEl(<ShopPage />)} />
          <Route path="/home" element={<ToHome />} />
          <Route path="/protein-powder" element={<ToHome />} />
          <Route
            path="/checkout"
            element={
              <Suspense fallback={null}>
                <CheckoutPage />
              </Suspense>
            }
          />
          <Route
            path="/order/:token"
            element={
              <Suspense fallback={null}>
                <OrderStatusPage />
              </Suspense>
            }
          />
          <Route path="/payment-failed" element={placeholder('Payment', 'The payment result page arrives with the payment step.')} />
          <Route path="/track" element={lazyEl(<TrackOrderPage />)} />
          <Route path="/admin" element={lazyEl(<AdminShell />)}>
            <Route index element={<AdminIndex />} />
            <Route path="orders" element={lazyEl(<AdminOrders />)} />
            <Route path="coupons" element={lazyEl(<AdminCoupons />)} />
            <Route path="offers" element={lazyEl(<AdminOffers />)} />
          </Route>
          <Route
            path="/admin/login"
            element={
              <Suspense fallback={null}>
                <AdminLogin />
              </Suspense>
            }
          />
          <Route path={site.policies.contact} element={lazyEl(<ContactPage />)} />
          <Route path={site.policies.shipping} element={placeholder('Shipping policy', policyNote)} />
          <Route path={site.policies.refund} element={placeholder('Refund & cancellation policy', policyNote)} />
          <Route path={site.policies.privacy} element={lazyEl(<LegalPage doc={privacy} />)} />
          <Route path={site.policies.terms} element={placeholder('Terms of service', policyNote)} />
          <Route path="*" element={placeholder('Page not found', 'Sorry, we couldn’t find that page.')} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
