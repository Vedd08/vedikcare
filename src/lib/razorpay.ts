/**
 * Razorpay Standard Checkout (browser). checkout.js is loaded on demand from the checkout
 * page only, so the sales page doesn't pay for a third-party script. The key id comes from
 * /api/orders/create (it is public); the key secret never reaches the browser.
 */

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js'

export type RazorpaySuccess = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
export type RazorpayFailure = { error: { code?: string; description?: string; reason?: string; metadata?: { order_id?: string; payment_id?: string } } }

export type RazorpayOptions = {
  key: string
  amount: number
  currency: string
  order_id: string
  name: string
  description?: string
  image?: string
  prefill?: { name?: string; email?: string; contact?: string }
  notes?: Record<string, string>
  theme?: { color?: string }
  handler: (response: RazorpaySuccess) => void
  modal?: { ondismiss?: () => void; confirm_close?: boolean; escape?: boolean }
  retry?: { enabled: boolean; max_count?: number }
}

type RazorpayInstance = { open: () => void; on: (event: 'payment.failed', cb: (response: RazorpayFailure) => void) => void }

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance
  }
}

let loading: Promise<void> | null = null

/** Load checkout.js once; a failed load can be retried. */
export function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = CHECKOUT_SRC
    script.async = true
    script.onload = () => (window.Razorpay ? resolve() : reject(new Error('Razorpay Checkout failed to load')))
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('Razorpay Checkout failed to load'))
    }
    document.head.appendChild(script)
  })
  return loading
}

/** Open the payment window. Call after loadRazorpay(). */
export function openRazorpay(options: RazorpayOptions, onFailed: (response: RazorpayFailure) => void) {
  if (!window.Razorpay) throw new Error('Razorpay Checkout is not loaded')
  const rzp = new window.Razorpay(options)
  rzp.on('payment.failed', onFailed)
  rzp.open()
}

/** POST /api/orders/create response. */
export type CreatedOrder = { orderNo: string; razorpayOrderId: string; amount: number; currency: string; keyId: string; test: boolean }
