import { whatsappOrderHref } from '../../lib/contact'

/**
 * Shown when the address is outside Gujarat (no GSTIN yet, so the site can't take the order): opens
 * WhatsApp with a ready-made message that the customer sends themselves. Nothing is saved or charged
 * here. Renders nothing until the contact number is filled in (src/content/site.ts).
 */
export function OutsideGujarat({ pincode, state, qty, className = '' }: { pincode: string; state?: string; qty: number; className?: string }) {
  const href = whatsappOrderHref({ pincode, state, qty })
  if (!href) return null
  return (
    <div className={`rounded-2xl border border-gold/30 bg-cream p-4 ${className}`}>
      <p className="m-0 text-[13px] font-semibold leading-[1.5] text-body">
        Outside Gujarat? Message us on WhatsApp and we’ll tell you when we can deliver to you. No payment is taken now.
      </p>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex min-h-11 items-center rounded-full border-2 border-brown px-5 text-sm font-extrabold text-brown no-underline hover:bg-brown hover:text-btn-text"
      >
        Message us on WhatsApp
      </a>
    </div>
  )
}
