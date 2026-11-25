import { create } from 'zustand'

/** Transient UI state (not persisted). */
type UiState = {
  cartOpen: boolean
  /** True once the cart has been opened (the drawer's code is mounted from then on). */
  cartEverOpened: boolean
  openCart: () => void
  closeCart: () => void
}

export const useUi = create<UiState>()((set) => ({
  cartOpen: false,
  cartEverOpened: false,
  openCart: () => set({ cartOpen: true, cartEverOpened: true }),
  closeCart: () => set({ cartOpen: false }),
}))
