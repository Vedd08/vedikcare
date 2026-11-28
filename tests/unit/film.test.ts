import { describe, expect, it } from 'vitest'
import { FILM_FRAMES, filmVals, frameFor, keyframesFirst } from '../../src/components/landing/filmTimeline'

describe('opening film timeline', () => {
  it('maps progress to frames piecewise (as approved)', () => {
    expect(frameFor(0)).toBe(0)
    expect(frameFor(0.16)).toBe(53) // ingredients fly in
    expect(frameFor(0.34)).toBe(71) // ring holds
    expect(frameFor(0.72)).toBe(179) // crumble into powder
    expect(frameFor(0.94)).toBe(228) // settle
    expect(frameFor(1)).toBe(228) // hold, hand over to the hero
    expect(frameFor(0.25)).toBe(62) // halfway through the hold: 53 → 71
  })

  it('never goes backwards and stays inside the 229 frames', () => {
    let last = 0
    for (let i = 0; i <= 1000; i++) {
      const f = frameFor(i / 1000)
      expect(f).toBeGreaterThanOrEqual(last)
      expect(f).toBeLessThan(FILM_FRAMES)
      last = f
    }
  })

  it('fades the text beats in the prototype windows', () => {
    expect(filmVals(0).t0o).toBe(1)
    expect(filmVals(0.06).t0o).toBe(0)
    expect(filmVals(0.17).t1o).toBe(0)
    expect(filmVals(0.25).t1o).toBe(1)
    expect(filmVals(0.35).t1o).toBe(0)
    expect(filmVals(0.55).t2o).toBe(1)
    expect(filmVals(0.71).t2o).toBe(0)
    expect(filmVals(0.84).t3o).toBe(0)
    expect(filmVals(1).t3o).toBe(1)
    expect(filmVals(0.95).endCueO).toBe(1)
    expect(filmVals(1).headO).toBe(0)
  })

  it('loads every 8th frame first, then the rest, each exactly once', () => {
    const order = keyframesFirst(FILM_FRAMES, 8)
    expect(order.slice(0, 4)).toEqual([0, 8, 16, 24])
    expect(order.length).toBe(FILM_FRAMES)
    expect(new Set(order).size).toBe(FILM_FRAMES)
  })
})
