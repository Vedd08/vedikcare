/** Database row shapes (see supabase/migrations). Amounts are integer paise. */

/** 'cod' = cash on delivery, confirmed; it becomes 'paid' when the parcel is delivered. */
export type PaymentStatus = 'created' | 'paid' | 'cod' | 'failed' | 'abandoned' | 'refunded' | 'partially_refunded'
export type FulfilmentStatus = 'new' | 'packed' | 'shipped' | 'delivered'

export type OrderRow = {
  id: string
  order_no: string
  public_token: string
  is_test: boolean
  email: string
  mobile: string
  name: string
  line1: string
  line2: string
  landmark: string
  pincode: string
  city: string
  state: string
  state_code: string
  gstin: string | null
  business_name: string | null
  qty: number
  unit_price_paise: number
  unit_mrp_paise: number
  subtotal_paise: number
  discount_paise: number
  shipping_paise: number
  coupon_id: string | null
  coupon_code: string | null
  coupon_discount_paise: number
  /** Cash on delivery charge (COD orders only) */
  cod_fee_paise: number
  total_paise: number
  currency: string
  refunded_paise: number
  payment_status: PaymentStatus
  razorpay_order_id: string | null
  razorpay_payment_id: string | null
  payment_method: string | null
  paid_at: string | null
  failed_at: string | null
  failure_code: string | null
  needs_review: boolean
  review_reason: string | null
  credit_note_required: boolean
  fulfilment_status: FulfilmentStatus
  courier: string | null
  tracking_no: string | null
  /** Courier tracking page (https), optional */
  tracking_url: string | null
  packed_at: string | null
  shipped_at: string | null
  delivered_at: string | null
  /** Shiprocket: its order + shipment ids, when the order was created there, and the latest courier event */
  shiprocket_order_id: number | null
  shiprocket_shipment_id: number | null
  shiprocket_at: string | null
  courier_status: string | null
  courier_status_at: string | null
  courier_etd: string | null
  invoice_pdf_at: string | null
  customer_email_at: string | null
  admin_email_at: string | null
  whatsapp_at: string | null
  post_payment_attempts: number
  post_payment_error: string | null
  post_payment_lock_until: string | null
  created_at: string
  updated_at: string
}

export type InvoiceRow = {
  id: string
  order_id: string
  invoice_no: string
  series: string
  fy: string
  seq: number
  is_draft: boolean
  issued_at: string
  place_of_supply_code: string | null
  gst_rate_bp: number | null
  taxable_paise: number | null
  cgst_paise: number | null
  sgst_paise: number | null
  igst_paise: number | null
  pdf_path: string | null
}

export type OrderEventRow = {
  id: number
  order_id: string
  type: string
  source: string
  detail: Record<string, unknown>
  actor: string | null
  created_at: string
}

export type CouponRow = {
  id: string
  code: string
  description: string
  kind: 'percent' | 'flat'
  value: number
  max_discount_paise: number | null
  min_order_paise: number
  starts_at: string | null
  ends_at: string | null
  usage_limit: number | null
  once_per_customer: boolean
  used_count: number
  active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export type OfferRow = {
  id: string
  kind: 'offer' | 'festive'
  festival: string
  theme: 'cocoa' | 'gold' | 'diwali' | 'holi' | 'rakhi' | 'navratri' | 'christmas' | 'newyear'
  title: string
  subtitle: string
  badge: string
  coupon_id: string | null
  cta_label: string
  show_banner: boolean
  starts_at: string | null
  ends_at: string | null
  active: boolean
  sort_order: number
  created_by: string | null
  created_at: string
  updated_at: string
}
