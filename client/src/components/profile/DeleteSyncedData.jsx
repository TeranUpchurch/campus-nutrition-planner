import { useState } from 'react'
import useSync from '@/hooks/useSync'
import { t } from '@/i18n'

/**
 * "Delete my synced data" (plan task D4), last in Profile → Account: the one
 * destructive choice comes after the everyday ones (docs/UX_PLAN.md, U16).
 */
export default function DeleteSyncedData() {
  const { enabled, deleteSyncedData } = useSync()
  const [confirming, setConfirming] = useState(false)
  const [deleteStatus, setDeleteStatus] = useState('')
  const [deleting, setDeleting] = useState(false)
  if (!enabled) return null
  return (
    <div className="profile__account-delete">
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
