/**
 * Opening film timeline (Landing_OpeningFilm.dc.html): scroll progress 0…1 → frame index and
 * text-beat values. Pure, so it is unit-tested.
 */

export const FILM_FRAMES = 229
/** Pin length in viewport heights. */
export const FILM_PIN_VH = { desktop: 5, mobile: 4 } as const

/** Piecewise-linear progress → frame (229 frames). */
const SEGMENTS: [p: number, frame: number][] = [
  [0, 0], //       ingredients fly in
  [0.16, 53], //   ring holds
  [0.34, 71], //   crumble into powder
  [0.72, 179], //  settle
  [0.94, 228], //  hold the empty cream frame, hand over to the hero
  [1, 228],
]

export function frameFor(p: number) {
  if (p <= 0) return 0
  for (let k = 1; k < SEGMENTS.length; k++) {
    if (p <= SEGMENTS[k][0]) {
      const [p0, f0] = SEGMENTS[k - 1]
      const [p1, f1] = SEGMENTS[k]
      return Math.round(f0 + (f1 - f0) * ((p - p0) / Math.max(1e-6, p1 - p0)))
    }
  }
  return FILM_FRAMES - 1
}

/** Load order: keyframes first (every `step`th frame), then the rest — a coarse scrub is available quickly. */
export function keyframesFirst(count: number, step = 8) {
  const order: number[] = []
  for (let i = 0; i < count; i += step) order.push(i)
  for (let i = 0; i < count; i++) if (i % step) order.push(i)
  return order
}

const cl = (x: number) => Math.max(0, Math.min(1, x))
/** Fade in over a→b, out over c→d. */
const win = (p: number, a: number, b: number, c: number, d: number) => cl((p - a) / (b - a)) * (1 - cl((p - c) / (d - c)))

/** Text and chrome values at progress p — the prototype's renderVals(). */
export function filmVals(p: number) {
  const t0 = 1 - cl(p / 0.06)
  const t1 = win(p, 0.17, 0.22, 0.31, 0.35)
  const t2 = win(p, 0.42, 0.48, 0.66, 0.71)
  const t3 = cl((p - 0.84) / 0.07)
  return {
    headO: 1 - cl((p - 0.96) / 0.04),
    t0o: t0,
    t0y: -40 * (1 - t0),
    t1o: t1,
    t1y: 24 * (1 - cl((p - 0.17) / 0.05)) - 24 * cl((p - 0.31) / 0.04),
    t2o: t2,
    t2x: -36 * (1 - cl((p - 0.42) / 0.06)) - 24 * cl((p - 0.66) / 0.05),
    t3o: t3,
    t3y: 30 * (1 - t3),
    railO: p > 0.04 && p < 0.97 ? 1 : 0,
    railH: cl(p / 0.94),
    dots: [0, 0.34, 0.72].map((v, i) => ({
      on: p >= v + 0.001,
      now: (i === 0 && p < 0.34) || (i === 1 && p >= 0.34 && p < 0.72) || (i === 2 && p >= 0.72),
    })),
    endCueO: p > 0.93 && p < 0.995 ? 1 : 0,
  }
}
