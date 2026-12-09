import useAuth from '@/hooks/useAuth'
import useOnline from '@/hooks/useOnline'
import './AccountBanner.css'

/**
 * Account problems (session check failed, sign-out failed) as an inline banner
 * below the page header (AGENT_NOTES issue 20). It used to float over the page
 * content on phones. Escape or the close button dismisses it; a later failure
 * shows it again.
 */
export default function AccountBanner() {
  const { sessionError, accountError, retrySession, dismissAccountNotice } = useAuth()
  const online = useOnline()
  // Offline, OfflineNotice already explains it; one notice is enough (U19).
  const message = accountError || (online ? sessionError : '')
  if (!message) return null
  return (
    <div
      className={accountError ? 'account-banner' : 'account-banner account-banner--info'}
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
