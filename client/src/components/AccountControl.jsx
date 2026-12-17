import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import SignOutDialog from '@/components/SignOutDialog'
import useAuth from '@/hooks/useAuth'
import { ROUTES } from '@/utils/navigation'

export default function AccountControl() {
  const { user } = useAuth()
  const location = useLocation()
  // Sign-out asks whether to remove this account's entries.
  const [asking, setAsking] = useState(false)
  return (
    <div className="account-control">
      {user ? (
        <div className="account-control__user">
          {/* Who is signed in, and the way to the account settings (U14). */}
          <Link
            to={`${ROUTES.PROFILE}#account`}
            className="account-control__account"
            title={user.email}
          >
            <span className="account-control__avatar" aria-hidden="true">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="account-control__name">{user.name}</span>
            {/* Named by its own text, so the name says what is on screen. */}
            <span className="sr-only">(your account)</span>
          </Link>
          <button type="button" aria-haspopup="dialog" onClick={() => setAsking(true)}>
            Sign out
          </button>
          <SignOutDialog open={asking} onClose={() => setAsking(false)} />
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
    </div>
  )
}
