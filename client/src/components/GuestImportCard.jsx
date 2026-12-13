import { useState } from 'react'
import useSync from '@/hooks/useSync'
import { formatNumber } from '@shared/locale'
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
      <h2 id="guest-import-heading">{'Entries from before you signed in'}</h2>
      <p>
        {guestCount === 1
          ? `This browser has ${formatNumber(guestCount)} entry from before you signed in. Add it to your account?`
          : `This browser has ${formatNumber(guestCount)} entries from before you signed in. Add them to your account?`}
      </p>
      <div className="guest-import__actions">
        <button
          type="button"
          className="guest-import__primary"
          disabled={busy}
          onClick={() => answer('add')}
        >
          {'Add them'}
        </button>
        <button type="button" disabled={busy} onClick={() => answer('later')}>
          {'Not now'}
        </button>
        <button type="button" disabled={busy} onClick={() => answer('never')}>
          {'Don’t ask again'}
        </button>
      </div>
    </section>
  )
}
