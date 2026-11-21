/** Tiny pub/sub so the hero intro starts as the preloader curtain lifts. */
let done = false
const subs = new Set<() => void>()

export function onIntro(cb: () => void) {
  if (done) {
    cb()
    return () => {}
  }
  subs.add(cb)
  return () => {
    subs.delete(cb)
  }
}

export function markIntroDone() {
  if (done) return
  done = true
  subs.forEach((cb) => cb())
  subs.clear()
}
