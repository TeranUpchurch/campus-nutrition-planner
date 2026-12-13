import { useEffect, useState } from 'react'
import useAuth from '@/hooks/useAuth'
import { accountStorageKey } from '@/data/accountStorage'
import { WATER_STORAGE_KEY, changeCups, readWater } from '@shared/water'
import { saveFailureMessage, saveWithRoom } from '@/data/storageSpace'

function readStored(storageKey) {
  try {
    return readWater(localStorage.getItem(storageKey))
  } catch {
    return { days: {}, storageWarning: 'Browser storage is unavailable. Water cannot be saved.' }
  }
}

/** Cups of water per day for the account or guest (plan task M8). */
export function useWater() {
  const { user } = useAuth()
  const storageKey = accountStorageKey(WATER_STORAGE_KEY, user?.id)
  const [{ days, storageWarning }, setState] = useState(() => readStored(storageKey))
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === storageKey || event.key === null) setState(readStored(storageKey))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey])
  /** Adds (or with a negative delta removes) cups; false when nothing was saved. */
  const change = (date, delta, today) => {
    const next = changeCups(days, date, delta, today)
    if (!next) return false
    try {
      saveWithRoom(storageKey, JSON.stringify(next))
      setState({ days: next, storageWarning: '' })
      return true
    } catch (error) {
      setState((previous) => ({
        ...previous,
        storageWarning: saveFailureMessage(
          error,
          'Water could not be saved in this browser. Please try again.',
        ),
      }))
      return false
    }
  }
  return { days, storageWarning, change }
}
