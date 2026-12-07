/**
 * The customer order page's data (GET /api/order/:token → /order/:token).
 * Shared by the API (server) and the page (browser). Amounts are integer paise.
 */
export type OrderStatusView = {
  orderNo: string
  test: boolean
  createdAt: string
  paymentStatus: 'created' | 'paid' | 'failed' | 'abandoned' | 'refunded' | 'partially_refunded'
  fulfilmentStatus: 'new' | 'packed' | 'shipped' | 'delivered'
  paidAt: string | null
  packedAt: string | null
  shippedAt: string | null
  deliveredAt: string | null
  courier: string | null
  trackingNo: string | null
  /** Courier tracking page (https) when the admin added one */
  trackingUrl: string | null
  qty: number
  unitPricePaise: number
  subtotalPaise: number
  discountPaise: number
  /** Coupon applied at checkout (null = none) and what it took off the subtotal */
  couponCode: string | null
  couponDiscountPaise: number
  shippingPaise: number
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
