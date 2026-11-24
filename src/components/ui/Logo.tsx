import { assets, site } from '../../content/site'
import { Img } from './Img'

/**
 * VC mark + wordmark. The mark carries data-header-mark when it is the header
 * logo, so the intro can fly its own mark to that exact spot.
 */
export function Logo({
  tone = 'dark',
  markClass = 'h-[52px]',
  wordClass = 'h-7',
  headerMark = false,
  markHidden = false,
}: {
  tone?: 'dark' | 'light'
  markClass?: string
  wordClass?: string
  headerMark?: boolean
  /** Hidden while the intro's flying mark is on its way here. */
  markHidden?: boolean
}) {
  return (
    <span className="flex items-center gap-2.5">
      <Img
        src={assets.logoMark}
        alt=""
        width={326}
        height={220}
        className={`${markClass} w-auto`}
        data-header-mark={headerMark || undefined}
        style={markHidden ? { opacity: 0 } : undefined}
        draggable={false}
      />
      <Img
        src={tone === 'light' ? assets.wordmarkCream : assets.wordmark}
        alt={site.brand.name}
        width={559}
        height={110}
        className={`${wordClass} w-auto`}
        draggable={false}
      />
    </span>
  )
}
