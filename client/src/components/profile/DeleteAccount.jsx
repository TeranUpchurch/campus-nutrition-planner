import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useAuth from '@/hooks/useAuth'
import { removeAccountData } from '@/data/accountStorage'
import { ROUTES } from '@/utils/navigation'

/**
 * "Delete my account", the last block of Profile → Account. Self-service, so
 * deletion never waits on an inbox. Asks for the password again so a browser
 * left signed in cannot be used to delete someone's account.
 */
export default function DeleteAccount() {
  const { user, deleteAccount } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const opener = useRef(null)
  const input = useRef(null)

  const close = () => {
    setOpen(false)
    setPassword('')
    setProblem('')
    requestAnimationFrame(() => opener.current?.focus())
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!password) {
      setProblem('Enter your password to delete your account.')
      input.current?.focus()
      return
    }
    const userId = user?.id
    setBusy(true)
    setProblem('')
    try {
      await deleteAccount(password)
    } catch (error) {
      setBusy(false)
      setProblem(
        error.data?.fields?.password ||
          error.message ||
          'Your account could not be deleted. Please try again.',
      )
      input.current?.focus()
      return
    }
    try {
      removeAccountData(localStorage, userId)
    } catch {
      // Storage blocked: there is nothing this page can remove.
    }
    // Toasts close on a page change, so WelcomeToast shows this one on arrival.
    navigate(ROUTES.DASHBOARD, { state: { accountDeleted: true } })
  }

  return (
    <div className="profile__account-delete">
      <h3>{'Delete my account'}</h3>
      <p>
        {
          'Deletes your account, the entries saved to it and every sign-in, then removes this account’s entries from this browser. Download a copy first if you want to keep them. This cannot be undone.'
        }
      </p>
      {open ? (
        <form className="profile__account-form" onSubmit={submit} noValidate>
          <input
            type="email"
            name="username"
            autoComplete="username"
            value={user?.email || ''}
            readOnly
            hidden
          />
          <div className="profile__field">
            <label htmlFor="account-delete-password" className="profile__label">
              {'Enter your password to confirm'}
            </label>
            <input
              ref={input}
              id="account-delete-password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(problem)}
              aria-describedby={problem ? 'account-delete-error' : undefined}
              autoFocus
            />
            {problem && (
              <p className="profile__error" id="account-delete-error">
                {problem}
              </p>
            )}
          </div>
          <button type="submit" className="profile__reset" disabled={busy}>
            {busy ? 'Deleting…' : 'Delete my account'}
          </button>
          <button type="button" className="profile__reset" onClick={close}>
            {'Cancel'}
          </button>
        </form>
      ) : (
        <button ref={opener} type="button" className="profile__reset" onClick={() => setOpen(true)}>
          {'Delete my account…'}
        </button>
      )}
    </div>
  )
}
