import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { site } from './content/site'
import { HomePage } from './pages/HomePage'
import { RootLayout } from './RootLayout'

const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage'))
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'))
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'))

const policyNote = 'This page is being prepared and will be published before the store goes live.'

/** A code-split placeholder page (replaced by the real page in its build step). */
const placeholder = (title: string, note: string) => (
  <Suspense fallback={null}>
    <PlaceholderPage title={title} note={note} />
  </Suspense>
)

/**
 * Routes (declarative mode — we don't use loaders/actions, and it keeps the router
 * small). The homepage is in the main bundle; every other page is code-split so the
 * homepage's load (and Lighthouse score) doesn't grow.
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<RootLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route
            path="/checkout"
            element={
              <Suspense fallback={null}>
                <CheckoutPage />
              </Suspense>
            }
          />
          <Route path="/order/:token" element={placeholder('Your order', 'Order status arrives with the payment step.')} />
          <Route path="/payment-failed" element={placeholder('Payment', 'The payment result page arrives with the payment step.')} />
          <Route
            path="/admin"
            element={
              <Suspense fallback={null}>
                <AdminOrders />
              </Suspense>
            }
          />
          <Route
            path="/admin/login"
            element={
              <Suspense fallback={null}>
                <AdminLogin />
              </Suspense>
            }
          />
          <Route path={site.policies.contact} element={placeholder('Contact us', policyNote)} />
          <Route path={site.policies.shipping} element={placeholder('Shipping policy', policyNote)} />
          <Route path={site.policies.refund} element={placeholder('Refund & cancellation policy', policyNote)} />
          <Route path={site.policies.privacy} element={placeholder('Privacy policy', policyNote)} />
          <Route path={site.policies.terms} element={placeholder('Terms of service', policyNote)} />
          <Route path="*" element={placeholder('Page not found', 'Sorry, we couldn’t find that page.')} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
