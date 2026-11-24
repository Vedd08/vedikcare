import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { MAX_QTY, MRP_PAISE, PRICE_PAISE, site } from '../content/site'

/**
 * Cart store (persisted to localStorage). Only the store exists for now:
 * the cart page and Razorpay checkout are the next phase.
 */

export const PRODUCT_SKU = 'vc-protein-chocolate-28x36g'

export type CartItem = {
  sku: string
  name: string
  /** Selling price of one box (28 sachets), in paise — Razorpay takes `amount` in paise. */
  unitPricePaise: number
  /** MRP of one box, in paise. */
  mrpPaise: number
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
  unitPricePaise: PRICE_PAISE,
  mrpPaise: MRP_PAISE,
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
            items: s.items.map((i) => (i.sku === PRODUCT_SKU ? { ...i, unitPricePaise: PRICE_PAISE, mrpPaise: MRP_PAISE, qty: clampQty(i.qty + qty) } : i)),
          }
        }),
      buyNow: (qty) => set({ items: [product(qty)], checkoutRequested: true }),
      setQty: (sku, qty) => set((s) => ({ items: s.items.map((i) => (i.sku === sku ? { ...i, qty: clampQty(qty) } : i)) })),
      remove: (sku) => set((s) => ({ items: s.items.filter((i) => i.sku !== sku) })),
      clear: () => set({ items: [], checkoutRequested: false }),
    }),
    {
      name: 'vedikcare-cart',
      version: 2,
      // v1 stored rupees (`unitPrice`); v2 stores paise. Re-price old lines at today's price.
      migrate: (persisted, version) => {
        const state = persisted as { items?: { sku: string; name: string; qty: number }[]; checkoutRequested?: boolean }
        if (version < 2) {
          state.items = (state.items ?? []).map((i) => ({ sku: i.sku, name: i.name, qty: clampQty(i.qty), unitPricePaise: PRICE_PAISE, mrpPaise: MRP_PAISE }))
        }
        return state as CartState
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items, checkoutRequested: s.checkoutRequested }),
    },
  ),
)

/** Total boxes in the cart. */
export const selectCount = (s: CartState) => s.items.reduce((n, i) => n + i.qty, 0)
/** Cart total in paise (selling price). */
export const selectTotalPaise = (s: CartState) => s.items.reduce((n, i) => n + i.qty * i.unitPricePaise, 0)
/** Total savings against MRP, in paise. */
export const selectSavingsPaise = (s: CartState) => s.items.reduce((n, i) => n + i.qty * (i.mrpPaise - i.unitPricePaise), 0)
