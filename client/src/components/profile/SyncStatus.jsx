import { useEffect, useState } from 'react'
import useSync from '@/hooks/useSync'
import { DISPLAY_LOCALE } from '../../../../shared/locale.js'

function problemText(problem) {
  if (problem === 'offline')
    return 'Waiting for a connection. Your entries are saved on this device and will sync when you are back online.'
  if (problem === 'storage')
    return 'Sync paused: this browser’s storage is full. Download a copy of your data from your profile, then remove entries you no longer need.'
  if (problem === 'busy') return 'Sync is taking a short break. It will try again on its own.'
  return 'Could not sync just now. Your entries are saved on this device, and sync will try again soon.'
}

const relative = new Intl.RelativeTimeFormat(DISPLAY_LOCALE, { numeric: 'auto' })

/** "just now", "2 minutes ago", "3 hours ago", "yesterday"… */
function sinceText(iso, now = Date.now()) {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000)
  if (!Number.isFinite(seconds)) return ''
  if (seconds > -45) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes > -60) return relative.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (hours > -24) return relative.format(hours, 'hour')
  return relative.format(Math.round(hours / 24), 'day')
}

/**
 * Device sync state in Profile → Account (plan task D3): when it last synced,
 * why it is paused, and "Sync now". Saving never waits on sync.
 */
export default function SyncStatus() {
  const { enabled, syncing, lastSyncedAt, problem, syncNow } = useSync()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])
  if (!enabled) return null

  const text = syncing
    ? 'Syncing…'
    : problem
      ? problemText(problem)
      : lastSyncedAt
        ? `Synced ${sinceText(lastSyncedAt, now)}.`
        : 'Not synced yet.'

  return (
    <div className="profile__account-sync">
      <h3>{'Sync between devices'}</h3>
      <p>
        {
          'Your entries from the last 90 days are saved to your account, so they show up on any device where you sign in. Meal plans stay on each device.'
        }
      </p>
      <p className="profile__status" role="status" aria-live="polite">
        {text}
      </p>
      <button
        type="button"
        className="profile__reset"
        onClick={() => {
          setNow(Date.now())
          syncNow()
        }}
        disabled={syncing}
      >
        {'Sync now'}
      </button>
    </div>
  )
}
