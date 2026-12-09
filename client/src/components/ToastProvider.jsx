import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { TOAST_MS, ToastContext } from '@/data/toastContext'
import './ToastProvider.css'
import { t } from '@/i18n'

let nextId = 1

/**
 * One short message at a time, pinned to the bottom of the screen, with an
 * optional action such as Undo (plan task U9). It stays in view wherever the
 * page is scrolled, which an inline message at the top of a long page does not.
 *
 * - The message element is always in the page and is a polite live region, so
 *   screen readers announce each new message. The buttons sit outside it.
 * - It closes after TOAST_MS, but never while the pointer is over it or focus is
 *   inside it; Dismiss closes it at once. Focus is never moved into it.
 * - It belongs to the page that showed it: moving to another page hides it.
 */
export default function ToastProvider({ children }) {
  const { pathname } = useLocation()
  const [toast, setToast] = useState(null)
  const [held, setHeld] = useState({ pointer: false, focus: false })
  const cardRef = useRef(null)
  const dismissRef = useRef(null)
  const visible = toast && toast.path === pathname ? toast : null
  const paused = held.pointer || held.focus

  const showToast = useCallback(({ message, actionLabel, onAction }) => {
    setToast({ id: nextId++, message, actionLabel, onAction, path: window.location.pathname })
  }, [])
  const dismissToast = useCallback(() => setToast(null), [])
  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast])

  const focusInside = () => cardRef.current?.contains(document.activeElement)
  const close = () => {
    // Do not leave keyboard focus on a button that is about to disappear.
    if (focusInside()) document.getElementById('main-content')?.focus({ preventScroll: true })
    setHeld({ pointer: false, focus: false })
    dismissToast()
  }
  const act = () => {
    const keepFocus = focusInside()
    visible.onAction()
    // The action usually shows a follow-up message; keep focus in the toast.
    if (keepFocus) requestAnimationFrame(() => dismissRef.current?.focus())
  }

  const visibleId = visible?.id
  useEffect(() => {
    if (!visibleId || paused) return undefined
    const timer = setTimeout(
      () => setToast((current) => (current?.id === visibleId ? null : current)),
      TOAST_MS,
    )
    return () => clearTimeout(timer)
  }, [visibleId, paused])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-region">
        <div
          ref={cardRef}
          className={visible ? 'toast toast--open' : 'toast'}
          onMouseEnter={() => setHeld((h) => ({ ...h, pointer: true }))}
          onMouseLeave={() => setHeld((h) => ({ ...h, pointer: false }))}
          onFocus={() => setHeld((h) => ({ ...h, focus: true }))}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setHeld((h) => ({ ...h, focus: false }))
          }}
        >
          <p className="toast__message" role="status" aria-live="polite">
            {visible?.message ?? ''}
          </p>
          {visible?.actionLabel && (
            <button type="button" className="toast__action" onClick={act}>
              {visible.actionLabel}
            </button>
          )}
          {visible && (
            <button
              ref={dismissRef}
              type="button"
              className="toast__dismiss"
              aria-label={t('toast.dismiss')}
              onClick={close}
            >
              ×
            </button>
          )}
        </div>
      </div>
    </ToastContext.Provider>
  )
}
