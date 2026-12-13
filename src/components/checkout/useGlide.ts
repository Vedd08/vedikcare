import { useLayoutEffect, useRef, useState } from 'react'

/**
 * The sliding highlight behind the selected option of a group: put `ref` on the (relative)
 * group, `data-glide="<key>"` on each option, and render the highlight at `box`. It follows the
 * option's position and size, and re-measures when the group resizes.
 */
export function useGlide<T extends HTMLElement>(selected: string) {
  const ref = useRef<T>(null)
  const [box, setBox] = useState<{ y: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const group = ref.current
    if (!group) return
    const measure = () => {
      const opt = group.querySelector<HTMLElement>(`[data-glide="${selected}"]`)
      if (opt) setBox((b) => (b && b.y === opt.offsetTop && b.h === opt.offsetHeight ? b : { y: opt.offsetTop, h: opt.offsetHeight }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(group)
    return () => ro.disconnect()
  }, [selected])
  return { ref, box }
}
