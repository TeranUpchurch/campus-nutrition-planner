import { useState } from 'react'
import useSync from '@/hooks/useSync'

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
      <h3>{'Delete my synced data'}</h3>
      <p>
        {
          'Deletes the copy of your entries saved to your account and removes them from this browser. Download a copy first if you want to keep them. Your other devices keep what they have and only send new changes.'
        }
      </p>
      {confirming ? (
        <div className="profile__account-confirm" role="group" aria-label={'Delete my synced data'}>
          <p>{'Delete your synced entries and this browser’s copy? This cannot be undone.'}</p>
          <button
            type="button"
            className="profile__reset"
            disabled={deleting}
            onClick={async () => {
              setDeleting(true)
              try {
                await deleteSyncedData()
                setDeleteStatus('Your synced data was deleted.')
                setConfirming(false)
              } catch {
                setDeleteStatus('Could not delete your synced data. Please try again.')
              } finally {
                setDeleting(false)
              }
            }}
          >
            {'Yes, delete'}
          </button>
          <button type="button" className="profile__reset" onClick={() => setConfirming(false)}>
            {'Cancel'}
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
          {'Delete my synced data'}
        </button>
      )}
      <p className="profile__status" role="status">
        {deleteStatus}
      </p>
    </div>
  )
}
