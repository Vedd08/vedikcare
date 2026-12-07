/**
 * GST on GST-inclusive prices. All amounts are integer paise.
 *
 *   taxable = total × 100 / (100 + rate)        (rounded to the nearest paisa)
 *   gst     = total − taxable                    (so the parts always add up exactly)
 *   intra-state (place of supply = seller state 24, Gujarat): CGST = SGST = gst / 2
 *   inter-state: IGST = gst
 *
 * When gst/2 isn't a whole paisa, CGST and SGST are kept equal (as they must be) and the
 * taxable value absorbs the single paisa, so taxable + CGST + SGST still equals the total.
 */
import { SELLER_STATE_CODE } from '../src/shared/states.js'

export type GstSplit = {
  totalPaise: number
  rateBp: number
  taxablePaise: number
  intraState: boolean
  cgstPaise: number
  sgstPaise: number
  igstPaise: number
  gstPaise: number
}

/** Round half up for non-negative integer division a / b. */
const divRound = (a: number, b: number) => Math.floor((2 * a + b) / (2 * b))

export function splitInclusive(totalPaise: number, rateBp: number, placeOfSupplyCode: string): GstSplit {
  if (!Number.isInteger(totalPaise) || totalPaise < 0) throw new Error('totalPaise must be a non-negative integer')
  if (!Number.isInteger(rateBp) || rateBp < 0) throw new Error('rateBp must be a non-negative integer')
  const intraState = placeOfSupplyCode === SELLER_STATE_CODE
  let taxable = divRound(totalPaise * 10000, 10000 + rateBp)
  let gst = totalPaise - taxable
  if (!intraState) {
    return { totalPaise, rateBp, taxablePaise: taxable, intraState, cgstPaise: 0, sgstPaise: 0, igstPaise: gst, gstPaise: gst }
  }
  const half = divRound(gst, 2)
  gst = half * 2
  taxable = totalPaise - gst
  return { totalPaise, rateBp, taxablePaise: taxable, intraState, cgstPaise: half, sgstPaise: half, igstPaise: 0, gstPaise: gst }
}

/** "18%" / "2.5%" from basis points. */
export const ratePct = (bp: number) => `${(bp / 100).toFixed(2).replace(/\.?0+$/, '')}%`
