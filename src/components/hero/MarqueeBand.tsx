import { site } from '../../content/site'

// Each half holds the line twice so the loop never shows a gap on wide screens.
const once = site.marquee.join(' • ') + ' •'
const line = `${once} ${once}`

/** Brown brand band with the gold curved top line (from the catalogue), under the hero. */
export function MarqueeBand() {
  return (
    <div className="relative z-[3] -mt-3.5 h-[78px]">
      <svg aria-hidden="true" width="100%" height="24" viewBox="0 0 1440 24" preserveAspectRatio="none" className="block">
        <path d="M0 24 Q 720 -8 1440 24 Z" fill="#4A2416" />
        <path d="M0 22 Q 720 -10 1440 22" fill="none" stroke="#C9962B" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex h-[54px] items-center overflow-hidden bg-brown">
        <div
          className="flex whitespace-nowrap text-sm font-bold tracking-[.14em] text-[#F0DEBE]"
          style={{ animation: 'marquee 28s linear infinite' }}
        >
          <span className="pr-12">{line}</span>
          <span className="pr-12" aria-hidden="true">
            {line}
          </span>
        </div>
      </div>
    </div>
  )
}
