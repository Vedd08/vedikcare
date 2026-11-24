import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { MAX_QTY, PRICE, site } from '../content/site'

/**
 * Cart store (persisted to localStorage). Only the store exists for now:
 * the cart page and Razorpay checkout are the next phase.
 */

export const PRODUCT_SKU = 'vc-protein-chocolate-28x36g'

export type CartItem = {
  sku: string
  name: string
  /** Price of one box (28 sachets), in rupees. */
  unitPrice: number
  /** Number of boxes. */
  qty: number
}

type CartState = {
  items: CartItem[]
  /** Set by "Buy now" — the checkout phase picks this up and opens Razorpay. */
  checkoutRequested: boolean
  add: (qty: number) => void
  /** Replace the cart with this quantity and flag that the visitor wants to check out. */
  buyNow: (qty: number) => void
  setQty: (sku: string, qty: number) => void
  remove: (sku: string) => void
  clear: () => void
}

const clampQty = (n: number) => Math.max(1, Math.min(MAX_QTY, Math.round(n)))
const product = (qty: number): CartItem => ({
  sku: PRODUCT_SKU,
  name: site.product.fullName,
  unitPrice: PRICE.amount,
  qty: clampQty(qty),
})

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      checkoutRequested: false,
      add: (qty) =>
        set((s) => {
          const existing = s.items.find((i) => i.sku === PRODUCT_SKU)
          if (!existing) return { items: [...s.items, product(qty)] }
          return {
            items: s.items.map((i) => (i.sku === PRODUCT_SKU ? { ...i, unitPrice: PRICE.amount, qty: clampQty(i.qty + qty) } : i)),
          }
        }),
      buyNow: (qty) => set({ items: [product(qty)], checkoutRequested: true }),
      setQty: (sku, qty) => set((s) => ({ items: s.items.map((i) => (i.sku === sku ? { ...i, qty: clampQty(qty) } : i)) })),
      remove: (sku) => set((s) => ({ items: s.items.filter((i) => i.sku !== sku) })),
      clear: () => set({ items: [], checkoutRequested: false }),
    }),
    {
      name: 'vedikcare-cart',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items, checkoutRequested: s.checkoutRequested }),
    },
  ),
)

/** Total boxes in the cart. */
export const selectCount = (s: CartState) => s.items.reduce((n, i) => n + i.qty, 0)
/** Cart total in rupees. */
export const selectTotal = (s: CartState) => s.items.reduce((n, i) => n + i.qty * i.unitPrice, 0)
