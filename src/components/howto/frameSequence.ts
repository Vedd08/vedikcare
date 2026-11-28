import { assets } from '../../content/site'
import { FRAME_COUNT } from './timeline'

/**
 * The How to Use video as a 46-frame WebP sequence (public/assets/howto/). The loader and
 * canvas drawing live in lib/frameSequence (shared with the opening film).
 */
export { FrameSequence, afterFilmFrames, whenIdleAfterLoad } from '../../lib/frameSequence'

export type FrameMeta = { files: string[]; surface: number[]; w: number; h: number }

const fallbackMeta = (): FrameMeta => ({
  files: Array.from({ length: FRAME_COUNT }, (_, i) => `/assets/howto/frames/how_${String(i).padStart(2, '0')}.webp`),
  surface: Array(FRAME_COUNT).fill(0.3),
  w: 416,
  h: 915,
})

let metaPromise: Promise<FrameMeta> | null = null
export function loadFrameMeta(): Promise<FrameMeta> {
  metaPromise ??= fetch(assets.howtoFramesJson)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j) => ({
      files: j.files as string[],
      surface: j.liquidSurfaceY_fractionOfFrame as number[],
      w: j.frameSize?.w ?? 416,
      h: j.frameSize?.h ?? 915,
    }))
    .catch(() => fallbackMeta())
  return metaPromise
}
