import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import useAuth from '@/hooks/useAuth'
import { accountStorageKey } from '@/data/accountStorage'
import { saveFailureMessage, saveWithRoom } from '@/data/storageSpace'

function load(key, read, unavailable) {
  try {
    return read(localStorage.getItem(key))
  } catch {
    return { ...read(null), storageWarning: unavailable }
  }
}

/**
 * One record kept in this browser for the signed-in account or the guest.
 * `read(raw)` turns the stored JSON into `{ ...fields, storageWarning }`;
 * `toStored(fields)` is what gets written back. Another tab's changes are read
 * again at once. `save(fields)` returns false and sets `storageWarning` when the
 * browser refuses. `latest.current` is the newest state, so an Undo that runs
 * later from a toast starts from it rather than from an old render.
 */
export function useStoredState(baseKey, read, toStored, { unavailable, failed }) {
  const { user } = useAuth()
  const key = accountStorageKey(baseKey, user?.id)
  const [state, setState] = useState(() => load(key, read, unavailable))
  const latest = useRef(state)
  useLayoutEffect(() => {
    latest.current = state
  }, [state])
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === key || event.key === null) setState(load(key, read, unavailable))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key, read, unavailable])
  const save = (fields) => {
    try {
      saveWithRoom(key, JSON.stringify(toStored(fields)))
      latest.current = { ...fields, storageWarning: '' }
      setState(latest.current)
      return true
    } catch (error) {
      setState((previous) => ({ ...previous, storageWarning: saveFailureMessage(error, failed) }))
      return false
    }
  }
  return [state, save, latest]
}
