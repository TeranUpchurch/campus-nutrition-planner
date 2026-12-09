import { useState } from 'react'
import { buildDataExport, exportFileName } from '@/data/dataExport'
import useAuth from '@/hooks/useAuth'
import { t } from '@/i18n'

/**
 * "Download my data": a JSON copy of what this browser holds for the account or
 * guest. Read-only, made in the browser; nothing is sent anywhere.
 */
export default function DataExport() {
  const { user } = useAuth()
  const [status, setStatus] = useState('')
  const download = () => {
    try {
      const exportedAt = new Date().toISOString()
      const data = buildDataExport(localStorage, user?.id, exportedAt)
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
      setStatus(t('export.done'))
    } catch {
      setStatus(t('export.failed'))
    }
  }
  return (
    <section className="profile__data" aria-labelledby="data-export-heading">
      <h2 id="data-export-heading">{t('export.heading')}</h2>
      <p>{user ? t('export.textAccount') : t('export.textGuest')}</p>
      <button type="button" className="profile__reset" onClick={download}>
        {t('export.button')}
      </button>
      <p className="profile__status" role="status">
        {status}
      </p>
    </section>
  )
}
