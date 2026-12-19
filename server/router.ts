/**
 * One entry point for every /api route.
 *
 * Vercel's Hobby plan allows at most 12 functions per deployment, and each file under api/
 * is one function. So the handlers live in routes/** (same file-based layout: [param] segments,
 * index.ts = the folder's path) and api/router.ts is the only function: vercel.json rewrites
 * /api/:path* to it, and it dispatches here. The local dev server (server/dev-api.ts) uses this
 * same table, so local and production routing can't drift apart.
 *
 * Imports are static on purpose: Vercel bundles only the files it can trace from api/router.ts.
 * Adding a route = add the file under routes/ and a line below (tests/unit/router.test.ts fails
 * if a file is missing from the table).
 */
import * as accountCode from '../routes/account/code.js'
import * as account from '../routes/account/index.js'
import * as accountOrders from '../routes/account/orders.js'
import * as accountVerify from '../routes/account/verify.js'
import * as adminCouponsId from '../routes/admin/coupons/[id].js'
import * as adminCoupons from '../routes/admin/coupons/index.js'
import * as adminDashboard from '../routes/admin/dashboard.js'
import * as adminExport from '../routes/admin/export.js'
import * as adminOffersId from '../routes/admin/offers/[id].js'
import * as adminOffers from '../routes/admin/offers/index.js'
import * as adminOrderInvoice from '../routes/admin/orders/[id]/invoice.js'
import * as adminOrder from '../routes/admin/orders/[id]/index.js'
import * as adminOrderResend from '../routes/admin/orders/[id]/resend.js'
import * as adminOrderLabel from '../routes/admin/orders/[id]/label.js'
import * as adminOrderShip from '../routes/admin/orders/[id]/ship.js'
import * as adminOrderShadowfax from '../routes/admin/orders/[id]/shadowfax.js'
import * as adminShadowfaxSync from '../routes/admin/shadowfax/sync.js'
import * as adminOrderStatus from '../routes/admin/orders/[id]/status.js'
import * as adminOrders from '../routes/admin/orders/index.js'
import * as cartRemind from '../routes/cart/remind.js'
import * as contact from '../routes/contact.js'
import * as couponsValidate from '../routes/coupons/validate.js'
import * as courierShadowfax from '../routes/courier/shadowfax.js'
import * as cronCartReminders from '../routes/cron/cart-reminders.js'
import * as cronMaintenance from '../routes/cron/maintenance.js'
import * as offers from '../routes/offers/index.js'
import * as orderToken from '../routes/order/[token]/index.js'
import * as orderTokenInvoice from '../routes/order/[token]/invoice.js'
import * as orderLookup from '../routes/order/lookup.js'
import * as orderRemind from '../routes/order/remind.js'
import * as ordersCreate from '../routes/orders/create.js'
import * as ordersVerify from '../routes/orders/verify.js'
import * as pincode from '../routes/pincode/[pin].js'
import * as razorpayWebhook from '../routes/razorpay/webhook.js'
import * as shippingQuote from '../routes/shipping/quote.js'

type Handler = (request: Request) => Promise<Response> | Response
type RouteModule = Partial<Record<string, unknown>>

/** Route pattern (path under /api, as in routes/**) → its module. */
export const ROUTES: Record<string, RouteModule> = {
  account: account,
  'account/code': accountCode,
  'account/orders': accountOrders,
  'account/verify': accountVerify,
  'admin/coupons': adminCoupons,
  'admin/coupons/[id]': adminCouponsId,
  'admin/dashboard': adminDashboard,
  'admin/export': adminExport,
  'admin/offers': adminOffers,
  'admin/offers/[id]': adminOffersId,
  'admin/orders': adminOrders,
  'admin/orders/[id]': adminOrder,
  'admin/orders/[id]/invoice': adminOrderInvoice,
  'admin/orders/[id]/resend': adminOrderResend,
  'admin/orders/[id]/ship': adminOrderShip,
  'admin/orders/[id]/shadowfax': adminOrderShadowfax,
  'admin/shadowfax/sync': adminShadowfaxSync,
  'admin/orders/[id]/label': adminOrderLabel,
  'admin/orders/[id]/status': adminOrderStatus,
  'cart/remind': cartRemind,
  contact: contact,
  'coupons/validate': couponsValidate,
  'courier/shadowfax': courierShadowfax,
  'cron/cart-reminders': cronCartReminders,
  'cron/maintenance': cronMaintenance,
  offers: offers,
  'order/[token]': orderToken,
  'order/[token]/invoice': orderTokenInvoice,
  'order/lookup': orderLookup,
  'order/remind': orderRemind,
  'orders/create': ordersCreate,
  'orders/verify': ordersVerify,
  'pincode/[pin]': pincode,
  'razorpay/webhook': razorpayWebhook,
  'shipping/quote': shippingQuote,
}

const isParam = (p: string) => p.startsWith('[')

// Static segments win over [param] segments (order/lookup before order/[token]).
const TABLE = Object.entries(ROUTES)
  .map(([pattern, mod]) => ({ pattern, parts: pattern.split('/'), mod }))
  .sort((a, b) => a.parts.filter(isParam).length - b.parts.filter(isParam).length)

/** The route for a path under /api (e.g. "order/VC-1/invoice"), or undefined. */
export function matchRoute(path: string) {
  const segs = path.split('/').filter(Boolean)
  return TABLE.find((r) => r.parts.length === segs.length && r.parts.every((p, i) => isParam(p) || p === segs[i]))
}

/**
 * The /api path a request is for. Behind the rewrite Vercel passes it as ?__route=; the
 * pathname is the fallback (local dev, or a platform that keeps the original URL).
 */
export function routePath(url: URL) {
  const fromRewrite = url.searchParams.get('__route')
  return (fromRewrite ?? url.pathname.replace(/^\/api\/?/, '')).replace(/^\/+|\/+$/g, '')
}

export async function dispatch(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const path = routePath(url)
  const route = matchRoute(path)
  if (!route) return Response.json({ error: 'Not found' }, { status: 404 })
  const handler = route.mod[request.method] as Handler | undefined
  if (typeof handler !== 'function') return Response.json({ error: 'Method not allowed' }, { status: 405 })

  // Hand the handler the URL it would have had as its own function: /api/<path>?<query>,
  // so pathSegment()/lastSegment() and query parsing work unchanged.
  url.searchParams.delete('__route')
  url.pathname = `/api/${path}`
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  // Raw bytes, untouched: the Razorpay webhook verifies its signature over the exact body.
  const body = hasBody ? await request.arrayBuffer() : undefined
  return handler(new Request(url, { method: request.method, headers: request.headers, body: body && body.byteLength ? body : undefined }))
}
