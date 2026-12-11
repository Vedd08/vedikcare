import { site } from '../../content/site'
import { Img } from '../ui/Img'
import { SiteLink } from '../ui/SiteLink'

const { upcoming } = site.shop
const names = upcoming.items.map((f) => f.title.replace(/ flavour$/, '')).join(' & ')

/**
 * Homepage strip right after the hero: the flavours that are coming (out of stock), with a link
 * down to their cards in the Shop section. Hidden once there are no upcoming flavours.
 */
export function FlavourStrip() {
  if (!upcoming.items.length) return null
  return (
    <aside aria-labelledby="h-flavour-strip" className="on-dark bg-brown text-on-dark">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-[6%] py-5 sm:flex-row sm:items-center sm:gap-6 md:py-6">
        <div aria-hidden="true" className="flex flex-none -space-x-4">
          {upcoming.items.map((f) => (
            <Img
              key={f.id}
              src={f.image.small}
              alt=""
              width={720}
              height={480}
              // Near the top of the page: no lazy loading (Img still waits for first paint).
              decoding="async"
              className="h-[60px] w-[90px] rounded-[12px] border-2 border-gold-light/70 object-cover shadow-[0_8px_18px_rgba(0,0,0,.25)] md:h-[72px] md:w-[108px]"
            />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[11.5px] font-extrabold uppercase tracking-[.2em] text-gold-light">{upcoming.strip.eyebrow}</p>
          <h2 id="h-flavour-strip" className="m-0 mt-1 font-display text-[clamp(20px,2vw,26px)] font-extrabold leading-[1.2] text-[#FFF3DA]">
            {upcoming.strip.title(names)}
          </h2>
          <p className="m-0 mt-1 text-[14px] font-medium text-on-dark-muted">{upcoming.strip.text}</p>
        </div>
        <SiteLink
          href={`#${upcoming.id}`}
          className="flex-none self-start rounded-full border-2 border-gold-light px-5 py-2.5 text-[14px] font-bold text-gold-light no-underline transition-colors hover:bg-gold-light hover:text-brown sm:self-center"
        >
          {upcoming.strip.link} ↓
        </SiteLink>
      </div>
    </aside>
  )
}
