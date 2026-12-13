import { useState } from 'react'
import { NOTE_LIMIT } from '@shared/notes'
import { useNotes } from '@/hooks/useNotes'
import { FieldError } from './fields'
import { formatNumber } from '@shared/locale'

/**
 * A private note for the day shown (plan task M9), such as "felt hungry after
 * lunch". Saved when the box is left or with Save, so switching days keeps it.
 * Notes stay in this browser and are never sent anywhere.
 */
export default function DayNote({ date, today }) {
  const { notes, storageWarning, saveNote } = useNotes()
  const saved = notes[date] ?? ''
  const [draft, setDraft] = useState(saved)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const changed = draft.trim() !== saved
  const save = () => {
    if (!changed) return
    const problem = saveNote(date, draft, today)
    setError(problem)
    if (!problem) setStatus(draft.trim() ? 'Note saved.' : 'Note removed.')
  }
  return (
    <form
      className="log-food__note"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
      noValidate
    >
      <div className="log-food__field">
        <label htmlFor="day-note">
          {'Notes for this day'} <span>{'(private, saved in this browser)'}</span>
        </label>
        <textarea
          id="day-note"
          rows={3}
          maxLength={NOTE_LIMIT}
          value={draft}
          placeholder={'e.g. Felt hungry after lunch'}
          onChange={(event) => {
            setDraft(event.target.value)
            setStatus('')
          }}
          onBlur={save}
          aria-invalid={Boolean(error)}
          aria-describedby={['day-note-status', error && 'day-note-error']
            .filter(Boolean)
            .join(' ')}
        />
        <FieldError error={error || storageWarning} id="day-note-error" />
      </div>
      <div className="log-food__note-actions">
        <button type="submit" className="log-food__secondary" disabled={!changed}>
          {'Save note'}
        </button>
        <p id="day-note-status" className="log-food__note-status" aria-live="polite">
          {status ||
            (draft.length > NOTE_LIMIT - 100
              ? NOTE_LIMIT - draft.length === 1
                ? `${formatNumber(NOTE_LIMIT - draft.length)} character left`
                : `${formatNumber(NOTE_LIMIT - draft.length)} characters left`
              : '')}
        </p>
      </div>
    </form>
  )
}
