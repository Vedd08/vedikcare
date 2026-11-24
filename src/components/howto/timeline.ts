/**
 * "Make your shake" scene as a pure function of scroll progress p (0 → 1).
 * Ported 1:1 from Homepage_Full.dc.html (DESIGN_SPEC.md §3c). Offsets are in
 * design px around the centre column and are scaled per layout by the caller.
 */

const cl = (x: number) => Math.max(0, Math.min(1, x))
const ez = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export const FRAME_COUNT = 46
/** Last frame of each phase: Pour 0→6, Shake 6→29, Enjoy 29→45. */
export const LAST_POUR_FRAME = 28

export type Scene = {
  p: number
  step: 0 | 1 | 2
  /** Sachet offset from its anchor (design px) and rotation (deg). */
  sx: number
  sy: number
  sr: number
  frame: number
  pouring: boolean
  glassScale: number
  pillsOn: [boolean, boolean, boolean]
  whenOn: boolean
  nodesOn: [boolean, boolean, boolean]
  /** Giant strip translateX, % of its own width. */
  stripX: number
  /** Gold glow alpha (.12 → .40). */
  glow: number
  hintOn: boolean
}

export function sceneAt(pIn: number): Scene {
  const p = cl(pIn)
  const l1 = cl(p / 0.33)
  const l2 = cl((p - 0.33) / 0.33)
  const l3 = cl((p - 0.66) / 0.34)
  const step: 0 | 1 | 2 = p < 0.33 ? 0 : p < 0.66 ? 1 : 2

  let sx: number, sy: number, sr: number
  if (step === 0) {
    const e = ez(cl(l1 / 0.7))
    sx = lerp(-420, -56, e)
    sy = lerp(-300, -384, e)
    sr = lerp(-18, 110, e)
  } else if (step === 1) {
    sx = -56
    sy = -384
    sr = 110 + Math.sin(l2 * Math.PI * 6) * 2
  } else {
    const e = ez(cl(l3 / 0.4))
    sx = lerp(-56, -190, e)
    sy = lerp(-384, 100, e)
    sr = lerp(110, -8, e)
  }

  let jf: number
  if (step === 0) jf = lerp(0, 6, cl((l1 - 0.6) / 0.4))
  else if (step === 1) jf = lerp(6, 29, l2)
  else jf = lerp(29, 45, cl(l3 / 0.8))
  const frame = Math.round(jf)

  return {
    p,
    step,
    sx,
    sy,
    sr,
    frame,
    pouring: frame >= 1 && frame <= LAST_POUR_FRAME && ((step === 0 && l1 > 0.62) || step === 1),
    glassScale: 1 + 0.06 * ez(l3),
    pillsOn: [l3 > 0.42, l3 > 0.54, l3 > 0.66],
    whenOn: l3 > 0.72,
    nodesOn: [p >= 0, p >= 0.33, p >= 0.66],
    stripX: -p * 38,
    glow: 0.12 + 0.28 * l3,
    hintOn: p < 0.04,
  }
}
