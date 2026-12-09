import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import SignOutDialog from '@/components/SignOutDialog'
import useAuth from '@/hooks/useAuth'
import { ROUTES } from '@/utils/navigation'

export default function AccountControl() {
  const { user } = useAuth()
  const location = useLocation()
  // Sign-out asks whether to remove this account's entries (plan task S17).
  const [asking, setAsking] = useState(false)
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
