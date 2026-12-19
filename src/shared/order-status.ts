/**
 * The customer order page's data (GET /api/order/:token → /order/:token).
 * Shared by the API (server) and the page (browser). Amounts are integer paise.
 */
export type OrderStatusView = {
  orderNo: string
  test: boolean
  createdAt: string
  /** 'cod' = cash on delivery, confirmed (becomes 'paid' on delivery) */
  paymentStatus: 'created' | 'paid' | 'cod' | 'failed' | 'abandoned' | 'refunded' | 'partially_refunded'
  fulfilmentStatus: 'new' | 'packed' | 'shipped' | 'delivered'
  paidAt: string | null
  packedAt: string | null
  shippedAt: string | null
  deliveredAt: string | null
  courier: string | null
  trackingNo: string | null
  /** Courier tracking page (https) when the admin added one */
  trackingUrl: string | null
  /** Latest courier update in plain words ("Out for delivery"), when the courier reports one */
  courierStatus: string | null
  courierStatusAt: string | null
  /** The courier's delivery estimate (ISO), when it gives one */
  courierEtd: string | null
  qty: number
  unitPricePaise: number
  subtotalPaise: number
  discountPaise: number
  /** Coupon applied at checkout (null = none) and what it took off the subtotal */
  couponCode: string | null
  couponDiscountPaise: number
  shippingPaise: number
  /** Cash on delivery charge (COD orders only) */
  codFeePaise: number
  totalPaise: number
  refundedPaise: number
  paymentMethod: string | null
  name: string
  address: string[]
  /** Masked: a••••@example.com */
  email: string
  /** Masked: ••••••3210 */
  mobile: string
  gstin: string | null
  businessName: string | null
  /** Null until the order is paid. Download: /api/order/:token/invoice (once `ready`). */
  invoice: { number: string; ready: boolean; draft: boolean } | null
}

/** One order in the signed-in customer's list (GET /api/account/orders → /track). */
export type MyOrder = Pick<OrderStatusView, 'orderNo' | 'createdAt' | 'qty' | 'totalPaise' | 'fulfilmentStatus' | 'packedAt' | 'shippedAt' | 'deliveredAt' | 'courierStatus' | 'courierEtd'> & {
  /** Opens the order page: /order/:token */
  token: string
  paymentStatus: 'paid' | 'cod' | 'refunded' | 'partially_refunded'
  /** The courier reported a problem (returned, cancelled, lost…): the team follows up */
  problem: boolean
}
