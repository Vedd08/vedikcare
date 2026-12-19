import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { lockScroll } from '../../lib/lockScroll'
import { useAccount } from '../../store/account'
import { LoginForm } from './LoginForm'

/** The sign-in window shown on Add to cart / Buy now. Native <dialog>: focus stays inside, Esc closes. */
export default function LoginDialog() {
  const open = useAccount((s) => s.loginOpen)
  return open ? <OpenDialog /> : null
}

function OpenDialog() {
  const close = useAccount((s) => s.closeLogin)
  const ref = useRef<HTMLDialogElement>(null)
  const { pathname } = useLocation()
  const openedOn = useRef(pathname)

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    lockScroll(true)
    return () => {
      dialog?.close()
      lockScroll(false)
    }
  }, [])

  // Followed the privacy link, or went back: the window belongs to the page it opened on.
  useEffect(() => {
    if (pathname !== openedOn.current) close()
  }, [pathname, close])

  return (
    <dialog
      ref={ref}
      aria-labelledby="login-title"
      data-lenis-prevent
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[26px] border border-gold/30 bg-card p-0 text-ink shadow-[0_30px_80px_rgba(43,20,11,.4)] backdrop:bg-[rgba(43,20,11,.55)]"
    >
      <div className="p-6 sm:p-8">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="login-title" className="m-0 font-display text-[28px] font-extrabold leading-[1.1]">
              Sign in to order
            </h2>
            <p className="m-0 mt-2 text-[14.5px] font-medium leading-[1.55] text-body">Then you can see where your order is at any time, without an order number.</p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-brown/25 bg-transparent text-xl text-brown hover:bg-brown hover:text-btn-text">
            ×
          </button>
        </div>
        <LoginForm autoFocus />
      </div>
    </dialog>
  )
}
