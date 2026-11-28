import { assets, site } from '../../content/site'
import { Img } from './Img'

/**
 * VC mark + wordmark.
 */
export function Logo({
  tone = 'dark',
  markClass = 'h-[52px]',
  wordClass = 'h-7',
}: {
  tone?: 'dark' | 'light'
  markClass?: string
  wordClass?: string
}) {
  return (
    <span className="flex items-center gap-2.5">
      <Img
        src={assets.logoMark}
        alt=""
        width={326}
        height={220}
        className={`${markClass} w-auto`}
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
