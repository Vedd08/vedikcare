import { Link } from 'react-router'
import { PageHeader } from '../components/layout/PageHeader'

/**
 * Temporary page for routes that are built in later steps (order status, payment failed,
 * admin) and for the policy pages, which the client will supply before launch.
 */
export default function PlaceholderPage({ title, note }: { title: string; note: string }) {
  return (
    <div className="min-h-svh bg-cream text-ink">
      <title>{`${title} · VedikCare`}</title>
      <meta name="robots" content="noindex" />
      <PageHeader />
      <main className="mx-auto max-w-[760px] px-[5%] py-16">
        <h1 className="m-0 font-display text-[clamp(32px,3.4vw,46px)] font-extrabold leading-[1.08]">{title}</h1>
        <p className="mt-4 text-[17px] font-medium leading-[1.65] text-body">{note}</p>
        <Link
          to="/"
          className="mt-8 inline-flex rounded-full border-2 border-brown px-6 py-3 text-[15px] font-extrabold text-brown no-underline hover:bg-brown hover:text-btn-text"
        >
          ← Back to homepage
        </Link>
      </main>
    </div>
  )
}
