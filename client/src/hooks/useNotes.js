import { useEffect, useState } from 'react'
import useAuth from '@/hooks/useAuth'
import { accountStorageKey } from '@/data/accountStorage'
import { NOTES_STORAGE_KEY, readNotes, validateNote, withNote } from '@shared/notes'
import { saveFailureMessage, saveWithRoom } from '@/data/storageSpace'

function readStored(storageKey) {
  try {
    return readNotes(localStorage.getItem(storageKey))
  } catch {
    return { notes: {}, storageWarning: 'Browser storage is unavailable. Notes cannot be saved.' }
  }
}

/** Daily notes for the account or guest (plan task M9). */
export function useNotes() {
  const { user } = useAuth()
  const storageKey = accountStorageKey(NOTES_STORAGE_KEY, user?.id)
  const [{ notes, storageWarning }, setState] = useState(() => readStored(storageKey))
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === storageKey || event.key === null) setState(readStored(storageKey))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey])
  /** Saves (or with empty text removes) a day's note; returns an error, or '' when saved. */
  const saveNote = (date, text, today) => {
    const error = validateNote(text, date, today)
    if (error) return error
    const next = withNote(notes, date, text)
    try {
      saveWithRoom(storageKey, JSON.stringify(next))
      setState({ notes: next, storageWarning: '' })
      return ''
    } catch (error) {
      return saveFailureMessage(
        error,
        'Your note could not be saved in this browser. Please try again.',
      )
    }
  }
  return { notes, storageWarning, saveNote }
}
