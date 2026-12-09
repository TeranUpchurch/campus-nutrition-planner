import useAuth from '@/hooks/useAuth'
import './AccountBanner.css'

/**
 * Account problems (session check failed, sign-out failed) as an inline banner
 * below the page header (AGENT_NOTES issue 20). It used to float over the page
 * content on phones. Escape or the close button dismisses it; a later failure
 * shows it again.
 */
export default function AccountBanner() {
  const { sessionError, accountError, retrySession, dismissAccountNotice } = useAuth()
  const message = accountError || sessionError
  if (!message) return null
  return (
    <div
      className="account-banner"
      role="alert"
      onKeyDown={(event) => {
        if (event.key === 'Escape') dismissAccountNotice()
      }}
    >
      <p>{message}</p>
      <div className="account-banner__actions">
        {sessionError && !accountError && (
          <button type="button" onClick={retrySession}>
            Try again
          </button>
        )}
        <button
          type="button"
          className="account-banner__close"
          aria-label="Dismiss"
          onClick={dismissAccountNotice}
        >
          ×
        </button>
      </div>
    </div>
  )
}
