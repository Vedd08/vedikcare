import type { ComponentPropsWithRef } from 'react'
import { useAfterFirstPaint } from '../../animations'

type Props = ComponentPropsWithRef<'img'> & {
  src: string
  /** Defer the request until after the first frame has painted (default true). */
  deferred?: boolean
}

/**
 * <img> that only requests its file after first paint, so non-critical images never
 * compete with the LCP. Always pass width/height so the box is reserved (no layout shift).
 */
export function Img({ src, deferred = true, alt = '', draggable = false, ...rest }: Props) {
  const ready = useAfterFirstPaint()
  return <img src={!deferred || ready ? src : undefined} alt={alt} draggable={draggable} {...rest} />
}
