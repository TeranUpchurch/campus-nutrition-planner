import useOnline from '@/hooks/useOnline'
import './AccountBanner.css'

/**
 * A calm note while the device is offline (docs/UX_PLAN.md, U19). Logging
 * works offline because entries are saved in this browser first; dining
 * menus, food search and sign-in need a connection.
 */
export default function OfflineNotice() {
  const online = useOnline()
  return (
    <div role="status" aria-live="polite">
      {!online && (
        <div className="account-banner account-banner--info">
          <p>
            You&rsquo;re offline. You can keep logging: entries are saved in this browser. Menus and
            food search come back when you reconnect.
          </p>
        </div>
      )}
    </div>
  )
}
