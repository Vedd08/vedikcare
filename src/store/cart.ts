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
  add: (qty: number) => void
  /** Buy now: the (single-product) cart becomes exactly this quantity — the same cart the drawer shows. */
  setCartQty: (qty: number) => void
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
      add: (qty) =>
        set((s) => {
          const existing = s.items.find((i) => i.sku === PRODUCT_SKU)
          if (!existing) return { items: [...s.items, product(qty)] }
          return {
            items: s.items.map((i) => (i.sku === PRODUCT_SKU ? { ...i, unitPricePaise: PRICE_PAISE, mrpPaise: MRP_PAISE, qty: clampQty(i.qty + qty) } : i)),
          }
        }),
      setCartQty: (qty) => set({ items: [product(qty)] }),
      setQty: (sku, qty) => set((s) => ({ items: s.items.map((i) => (i.sku === sku ? { ...i, qty: clampQty(qty) } : i)) })),
      remove: (sku) => set((s) => ({ items: s.items.filter((i) => i.sku !== sku) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: 'vedikcare-cart',
      version: 3,
      // v1 stored rupees (`unitPrice`) → re-price in paise. v1/v2 had a `checkoutRequested` flag → dropped.
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as { items?: { sku: string; name: string; qty: number }[] }
        const items = (state.items ?? []).map((i) => ({
          sku: i.sku,
          name: i.name,
          qty: clampQty(i.qty),
          unitPricePaise: PRICE_PAISE,
          mrpPaise: MRP_PAISE,
        }))
        return { items: version < 3 ? items : (state.items as CartItem[]) } as CartState
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items }),
    },
  ),
)

/** Total boxes in the cart. */
export const selectCount = (s: CartState) => s.items.reduce((n, i) => n + i.qty, 0)
/** Cart total in paise (selling price). */
export const selectTotalPaise = (s: CartState) => s.items.reduce((n, i) => n + i.qty * i.unitPricePaise, 0)
/** Total savings against MRP, in paise. */
export const selectSavingsPaise = (s: CartState) => s.items.reduce((n, i) => n + i.qty * (i.mrpPaise - i.unitPricePaise), 0)

/**
 * The WhatsApp cart reminder links to /checkout?cart=<boxes> (server/whatsapp.ts). An empty cart
 * (e.g. opened on another phone) gets that many boxes back; a cart that still has items is kept as is.
 * The parameter is removed from the address either way. Runs once, before the first render.
 */
export function restoreCartFromLink() {
  const url = new URL(window.location.href)
  const raw = url.searchParams.get('cart')
  if (raw === null) return
  const qty = Number(raw)
  if (Number.isInteger(qty) && qty >= 1 && !useCart.getState().items.length) useCart.getState().setCartQty(qty)
  url.searchParams.delete('cart')
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
}
