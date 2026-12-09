import { useEffect, useState } from 'react'
import useSync from '@/hooks/useSync'
import { DISPLAY_LOCALE } from '../../../../shared/locale.js'
import { t } from '@/i18n'

function problemText(problem) {
  if (problem === 'offline') return t('sync.problemOffline')
  if (problem === 'storage') return t('sync.problemStorage')
  if (problem === 'busy') return t('sync.problemBusy')
  return t('sync.problemError')
}

const relative = new Intl.RelativeTimeFormat(DISPLAY_LOCALE, { numeric: 'auto' })

/** "just now", "2 minutes ago", "3 hours ago", "yesterday"… */
function sinceText(iso, now = Date.now()) {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000)
  if (!Number.isFinite(seconds)) return ''
  if (seconds > -45) return t('sync.justNow')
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
  const { enabled, syncing, lastSyncedAt, problem, syncNow, deleteSyncedData } = useSync()
  const [confirming, setConfirming] = useState(false)
  const [deleteStatus, setDeleteStatus] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])
  if (!enabled) return null

  const text = syncing
    ? t('sync.syncing')
    : problem
      ? problemText(problem)
      : lastSyncedAt
        ? t('sync.synced', { when: sinceText(lastSyncedAt, now) })
        : t('sync.notYet')

  return (
    <div className="profile__account-sync">
      <h3>{t('sync.heading')}</h3>
      <p>{t('sync.note')}</p>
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
        {t('sync.now')}
      </button>

      <h3>{t('sync.deleteHeading')}</h3>
      <p>{t('sync.deleteNote')}</p>
      {confirming ? (
        <div className="profile__account-confirm" role="group" aria-label={t('sync.deleteHeading')}>
          <p>{t('sync.deleteConfirm')}</p>
          <button
            type="button"
            className="profile__reset"
            disabled={deleting}
            onClick={async () => {
              setDeleting(true)
              try {
                await deleteSyncedData()
                setDeleteStatus(t('sync.deleted'))
                setConfirming(false)
              } catch {
                setDeleteStatus(t('sync.deleteFailed'))
              } finally {
                setDeleting(false)
              }
            }}
          >
            {t('sync.deleteYes')}
          </button>
          <button type="button" className="profile__reset" onClick={() => setConfirming(false)}>
            {t('sync.deleteCancel')}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="profile__reset"
          onClick={() => {
            setDeleteStatus('')
            setConfirming(true)
          }}
        >
          {t('sync.delete')}
        </button>
      )}
      <p className="profile__status" role="status">
        {deleteStatus}
      </p>
    </div>
  )
}
