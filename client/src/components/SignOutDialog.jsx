import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { removeAccountData } from '@/data/accountStorage'
import useAuth from '@/hooks/useAuth'
import useSync from '@/hooks/useSync'
import { ROUTES } from '@/utils/navigation'

/**
 * Sign out, asking each time whether to also remove this account's entries
 * from the browser (for shared computers). Nothing is removed
 * unless the box is ticked and the sign-out succeeded.
 */
export default function SignOutDialog({ open, onClose }) {
  const { user, logout } = useAuth()
  const { enabled: syncOn } = useSync()
  const dialog = useRef(null)
  const [remove, setRemove] = useState(false)
  const [busy, setBusy] = useState(false)
  const [unsent, setUnsent] = useState(false)
  const submit = useRef(null)
  const titleId = useId()
  const noteId = useId()

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    // Each sign-out starts unticked: removal is never carried over (S17).
    if (open && !element.open) {
      setRemove(false)
      setUnsent(false)
      element.showModal()
    }
    if (!open && element.open) element.close()
  }, [open])

  // The button was disabled while busy, which drops focus: put it back.
  useEffect(() => {
    if (unsent) submit.current?.focus()
  }, [unsent])

  const signOut = async (event) => {
    event.preventDefault()
    const userId = user?.id
    setBusy(true)
    setUnsent(false)
    try {
      await logout({ removing: remove })
    } catch (error) {
      setBusy(false)
      // Still signed in, nothing removed: say why here and stay open.
      if (error.kind === 'unsent') {
        setUnsent(true)
        return
      }
      // AccountBanner shows the failure; nothing was removed.
      onClose()
      return
    }
    if (remove && userId) {
      try {
        removeAccountData(localStorage, userId)
      } catch {
        // Storage blocked: there is nothing this page can remove.
      }
    }
    setBusy(false)
    onClose()
  }

  return (
    <dialog
      ref={dialog}
      className="sign-out-dialog"
      aria-labelledby={titleId}
      aria-describedby={noteId}
      onClose={onClose}
    >
      <form method="dialog" onSubmit={signOut}>
        <h2 id={titleId}>{'Sign out?'}</h2>
        <label className="sign-out-dialog__check">
          <input
            type="checkbox"
            checked={remove}
            onChange={(event) => {
              setRemove(event.target.checked)
              setUnsent(false)
            }}
          />
          {'Also remove my entries from this browser'}
        </label>
        <p id={noteId} className="sign-out-dialog__note">
          {remove
            ? syncOn
              ? 'Your entries will be removed from this browser. Your account keeps the last 90 days, so they come back when you sign in.'
              : 'Your food log, profile, schedule, meal plans, notes, water, weight and activity will be deleted from this browser. This cannot be undone.'
            : 'Your food log, profile, schedule and other entries stay in this browser for when you sign in again. On a shared or public computer, tick the box.'}{' '}
          {remove && (
            <Link to={ROUTES.PROFILE} onClick={onClose}>
              {'Download a copy first'}
            </Link>
          )}
        </p>
        {unsent && (
          <p className="sign-out-dialog__problem" role="alert">
            {
              'Your latest entries haven’t reached your account yet, so you’re still signed in and nothing was removed. Try again in a moment, or untick the box to keep them in this browser.'
            }
          </p>
        )}
        <div className="sign-out-dialog__actions">
          <button type="submit" ref={submit} className="sign-out-dialog__primary" disabled={busy}>
            {busy ? 'Signing out…' : remove ? 'Sign out and remove' : 'Sign out'}
          </button>
          <button type="button" onClick={onClose} disabled={busy}>
            {'Cancel'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
