import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { removeAccountData } from '@/data/accountStorage'
import useAuth from '@/hooks/useAuth'
import useSync from '@/hooks/useSync'
import { ROUTES } from '@/utils/navigation'
import { t } from '@/i18n'

/**
 * Sign out, asking each time whether to also remove this account's entries
 * from the browser (plan task S17, for shared computers). Nothing is removed
 * unless the box is ticked and the sign-out succeeded.
 */
export default function SignOutDialog({ open, onClose }) {
  const { user, logout } = useAuth()
  const { enabled: syncOn } = useSync()
  const dialog = useRef(null)
  const [remove, setRemove] = useState(false)
  const [busy, setBusy] = useState(false)
  const titleId = useId()
  const noteId = useId()

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    // Each sign-out starts unticked: removal is never carried over (S17).
    if (open && !element.open) {
      setRemove(false)
      element.showModal()
    }
    if (!open && element.open) element.close()
  }, [open])

  const signOut = async (event) => {
    event.preventDefault()
    const userId = user?.id
    setBusy(true)
    try {
      await logout()
    } catch {
      // AccountBanner shows the failure; nothing was removed.
      setBusy(false)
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
        <h2 id={titleId}>{t('signOut.heading')}</h2>
        <label className="sign-out-dialog__check">
          <input
            type="checkbox"
            checked={remove}
            onChange={(event) => setRemove(event.target.checked)}
          />
          {t('signOut.remove')}
        </label>
        <p id={noteId} className="sign-out-dialog__note">
          {remove
            ? syncOn
              ? t('signOut.removeNoteSynced')
              : t('signOut.removeNote')
            : t('signOut.keepNote')}{' '}
          {remove && (
            <Link to={ROUTES.PROFILE} onClick={onClose}>
              {t('signOut.download')}
            </Link>
          )}
        </p>
        <div className="sign-out-dialog__actions">
          <button type="submit" className="sign-out-dialog__primary" disabled={busy}>
            {busy ? t('signOut.busy') : remove ? t('signOut.confirmRemove') : t('signOut.confirm')}
          </button>
          <button type="button" onClick={onClose} disabled={busy}>
            {t('signOut.cancel')}
          </button>
        </div>
      </form>
    </dialog>
  )
}
