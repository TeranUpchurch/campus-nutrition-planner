import { useState } from 'react'
import useSync from '@/hooks/useSync'
import { t } from '@/i18n'
import './GuestImportCard.css'

/**
 * Asks once whether entries saved in this browser before signing in should be
 * added to the account (plan task D4). Nothing is added without "Add them".
 */
export default function GuestImportCard() {
  const { enabled, guestCount, answerGuestCard } = useSync()
  const [busy, setBusy] = useState(false)
  if (!enabled || !guestCount) return null
  const answer = async (choice) => {
    setBusy(true)
    try {
      await answerGuestCard(choice)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="guest-import" aria-labelledby="guest-import-heading">
      <h2 id="guest-import-heading">{t('guestImport.heading')}</h2>
      <p>{t('guestImport.text', { count: guestCount })}</p>
      <div className="guest-import__actions">
        <button
          type="button"
          className="guest-import__primary"
          disabled={busy}
          onClick={() => answer('add')}
        >
          {t('guestImport.add')}
        </button>
        <button type="button" disabled={busy} onClick={() => answer('later')}>
          {t('guestImport.later')}
        </button>
        <button type="button" disabled={busy} onClick={() => answer('never')}>
          {t('guestImport.never')}
        </button>
      </div>
    </section>
  )
}
