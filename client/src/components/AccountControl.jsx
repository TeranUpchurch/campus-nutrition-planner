import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import useAuth from '@/hooks/useAuth'
import { ROUTES } from '@/utils/navigation'

export default function AccountControl() {
  const { user, logout, sessionError, refreshSession } = useAuth()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const signOut = async () => {
    setBusy(true)
    setError('')
    try {
      await logout()
    } catch (failure) {
      setError(failure.message || 'Could not sign out. Please try again.')
      setBusy(false)
    }
  }
  return (
    <div className="account-control">
      {user ? (
        <div className="account-control__user">
          <span className="account-control__avatar" aria-hidden="true">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="account-control__name" title={user.email}>
            {user.name}
          </span>
          <button type="button" disabled={busy} onClick={signOut}>
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      ) : (
        <Link
          className="account-control__signin"
          to={ROUTES.LOGIN}
          state={{ from: location.pathname + location.search }}
        >
          Sign in
        </Link>
      )}
      {(error || sessionError) && (
        <p className="account-control__error" role="alert">
          {error || sessionError}{' '}
          {sessionError && (
            <button type="button" onClick={refreshSession}>
              Retry
            </button>
          )}
        </p>
      )}
    </div>
  )
}
