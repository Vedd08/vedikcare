import type { CSSProperties } from 'react'

/** `--d` reveal delay for data-reveal / data-pop children, as in the homepage sections. */
export const d = (s: number) => ({ '--d': `${s.toFixed(2)}s` }) as CSSProperties
