import { useEffect, useState } from 'react'
import { FoodLogContext } from '@/data/foodLogContext'
import {
  FOOD_LOG_STORAGE_KEY,
  normalizeFoodEntry,
  readFoodLog,
  validateFoodEntry,
} from '@/data/foodLog'
import { campusToday } from '@/data/dining'
import useAuth from '@/hooks/useAuth'
import { accountStorageKey } from '@/data/accountStorage'

function initialLog(storageKey) {
  try {
    return readFoodLog(localStorage.getItem(storageKey))
  } catch {
    return {
      entries: [],
      storageWarning: 'Browser storage is unavailable. Foods cannot be saved right now.',
    }
  }
}

/** Shared state survives page changes; a failed write never reports a successful save. */
function FoodLogProvider({ children }) {
  const { user } = useAuth()
  const storageKey = accountStorageKey(FOOD_LOG_STORAGE_KEY, user?.id)
  const [{ entries, storageWarning }, setLog] = useState(() => initialLog(storageKey))
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === storageKey || event.key === null) setLog(initialLog(storageKey))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey])

  const persist = (next) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setLog({ entries: next, storageWarning: '' })
      return true
    } catch {
      setLog((previous) => ({
        ...previous,
        storageWarning: 'Your change could not be saved in this browser. Please try again.',
      }))
      return false
    }
  }
  const saveEntry = (draft) => {
    if (Object.keys(validateFoodEntry(draft, campusToday())).length) return false
    const entry = normalizeFoodEntry(draft)
    if (!entry.id) entry.id = crypto.randomUUID()
    const next = entries.some((item) => item.id === entry.id)
      ? entries.map((item) => (item.id === entry.id ? entry : item))
      : [...entries, entry]
    return persist(next)
  }
  const saveEntries = (drafts) => {
    if (
      !Array.isArray(drafts) ||
      !drafts.length ||
      drafts.some((draft) => Object.keys(validateFoodEntry(draft, campusToday())).length)
    )
      return false
    const merged = new Map(entries.map((entry) => [entry.id, entry]))
    for (const draft of drafts) {
      const entry = normalizeFoodEntry(draft)
      if (!entry.id) entry.id = crypto.randomUUID()
      // Stable plan IDs make a repeated save idempotent.
      if (!merged.has(entry.id)) merged.set(entry.id, entry)
    }
    return persist([...merged.values()])
  }
  const removeEntry = (id) => persist(entries.filter((entry) => entry.id !== id))
  const restoreEntry = (entry) =>
    entries.some((item) => item.id === entry.id) || persist([...entries, entry])
  return (
    <FoodLogContext.Provider
      value={{ entries, storageWarning, saveEntry, saveEntries, removeEntry, restoreEntry }}
    >
      {children}
    </FoodLogContext.Provider>
  )
}

export default FoodLogProvider
