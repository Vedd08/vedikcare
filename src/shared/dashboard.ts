/** GET /api/admin/dashboard?days=7|30|90 — shared by the API and the admin dashboard. Money in paise. */
export const DASHBOARD_RANGES = [7, 30, 90] as const
export type DashboardRange = (typeof DASHBOARD_RANGES)[number]

export type Kpi = { value: number; previous: number }

export type DashboardData = {
  days: DashboardRange
  /** IST date (YYYY-MM-DD) of the first and last day in the range */
  from: string
  to: string
  kpis: {
    netRevenuePaise: Kpi
    paidOrders: Kpi
    avgOrderPaise: Kpi
    boxes: Kpi
    /** paid ÷ checkouts started, 0–1 */
    conversion: Kpi
    customers: Kpi
    refundsPaise: Kpi
    couponDiscountPaise: Kpi
  }
  /** One point per IST day, oldest first */
  series: { date: string; revenuePaise: number; orders: number }[]
  /** Paid orders by where they are now (all time, not refunded) */
  pipeline: { new: number; packed: number; shipped: number; delivered: number }
  attention: { needsReview: number; toPack: number; inTransit: number; abandonedInRange: number; failedInRange: number }
  /** orders: paid today + cash-on-delivery orders placed today; revenuePaise: money received today */
  today: { orders: number; revenuePaise: number; codOrders: number; codToCollectPaise: number }
  states: { state: string; orders: number; revenuePaise: number }[]
  methods: { method: string; orders: number }[]
  coupons: { code: string; orders: number; discountPaise: number; revenuePaise: number }[]
  repeatCustomers: number
  recent: {
    id: string
    orderNo: string
    createdAt: string
    name: string
    city: string
    totalPaise: number
    paymentStatus: string
    fulfilmentStatus: string
    couponCode: string | null
    token: string
  }[]
}
