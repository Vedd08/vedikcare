import { parseShipping } from '../shared/pricing'

/** Shipping as configured for this build (see SHIPPING_PAISE). */
export const SHIPPING = parseShipping(__SHIPPING_PAISE__)
