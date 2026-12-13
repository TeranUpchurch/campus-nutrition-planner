import { useState } from 'react'
import { buildDataExport, exportFileName } from '@/data/dataExport'
import useAuth from '@/hooks/useAuth'
import useSync from '@/hooks/useSync'

/**
 * "Download my data": a JSON copy of what this browser holds for the account or
 * guest. Read-only, made in the browser; nothing is sent anywhere.
 */
export default function DataExport() {
  const { user } = useAuth()
  const { enabled: syncOn, fetchServerCopy } = useSync()
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const download = async () => {
    setBusy(true)
    try {
      const exportedAt = new Date().toISOString()
      const data = buildDataExport(localStorage, user?.id, exportedAt)
      // With device sync, the account's server copy is included too (plan task D4).
      if (syncOn) {
        try {
          data.serverCopy = await fetchServerCopy()
        } catch {
          data.serverCopy = null
          data.serverCopyNote =
            'The server copy could not be fetched; this file has this browser’s entries.'
        }
      }
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      )
      const link = document.createElement('a')
      link.href = url
      link.download = exportFileName(exportedAt)
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setStatus('Your data was downloaded as a JSON file.')
    } catch {
      setStatus('Your data could not be downloaded in this browser.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="profile__data" aria-labelledby="data-export-heading">
      <h2 id="data-export-heading">{'Your data'}</h2>
      <p>
        {user
          ? 'Download a copy of everything this browser has saved for your account: food log, profile, schedule, meal plan, saved meals, notes, water, weight and activity.'
          : 'Download a copy of everything this browser has saved for you as a guest: food log, profile, schedule, meal plan, saved meals, notes, water, weight and activity.'}
      </p>
      <button type="button" className="profile__reset" onClick={download} disabled={busy}>
        {'Download my data'}
      </button>
      <p className="profile__status" role="status">
        {status}
      </p>
    </section>
  )
}
