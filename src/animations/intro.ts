import { CONDITIONS } from './gsap'

/**
 * Intro event bus.
 *  - 'reveal': the hero starts showing through the iris → hero entrance animations start.
 *  - 'done':   the intro is gone → hero auto-play timer starts, scrolling unlocks.
 * When the intro doesn't play (reduced motion, or already seen this session),
 * both phases are considered fired from the start.
 */
export type IntroPhase = 'reveal' | 'done'

const SESSION_KEY = 'vc-intro-seen'

function decidePlay() {
  if (typeof window === 'undefined') return false
  if (matchMedia(CONDITIONS.reduceMotion).matches) return false
  // Deep links (e.g. /#shop) go straight to their section.
  if (location.hash.length > 1) return false
  try {
    return sessionStorage.getItem(SESSION_KEY) !== '1'
  } catch {
    return true
  }
}

/** Decided once at startup so every component agrees. */
export const introWillPlay = decidePlay()

export function markIntroSeen() {
  try {
    sessionStorage.setItem(SESSION_KEY, '1')
  } catch {
    /* private mode — intro may replay, harmless */
  }
}

const fired: Record<IntroPhase, boolean> = { reveal: !introWillPlay, done: !introWillPlay }
const subs: Record<IntroPhase, Set<() => void>> = { reveal: new Set(), done: new Set() }

/**
 * True once `phase` has fired (always true when the intro doesn't play). The homepage
 * uses this so returning from /checkout neither replays the intro nor holds the hero back.
 */
export const introFired = (phase: IntroPhase) => fired[phase]

/** Runs `cb` when `phase` fires (immediately if it already has). Returns an unsubscribe. */
export function onIntro(phase: IntroPhase, cb: () => void) {
  if (fired[phase]) {
    cb()
    return () => {}
  }
  subs[phase].add(cb)
  return () => {
    subs[phase].delete(cb)
  }
}

export function emitIntro(phase: IntroPhase) {
  if (phase === 'done' && !fired.reveal) emitIntro('reveal')
  if (fired[phase]) return
  fired[phase] = true
  subs[phase].forEach((cb) => cb())
  subs[phase].clear()
}
