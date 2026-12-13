import { useEffect, useState } from 'react'
import useAuth from '@/hooks/useAuth'
import { accountStorageKey } from '@/data/accountStorage'
import { saveFailureMessage, saveWithRoom } from '@/data/storageSpace'
import {
  SAVED_FOODS_STORAGE_KEY,
  SAVED_ITEMS_LIMIT,
  readSavedFoods,
  validateSavedItem,
} from '@shared/savedFoods'

function readStored(storageKey) {
  try {
    return readSavedFoods(localStorage.getItem(storageKey))
  } catch {
    return { items: [], storageWarning: 'Browser storage is unavailable. Meals cannot be saved.' }
  }
}

/**
 * Saved meals and starred foods for the signed-in account, or the guest (plan
 * task M7). Like the food log, each account has its own key and guest items are
 * never moved into an account. Every change returns false when nothing was saved.
 */
export function useSavedFoods() {
  const { user } = useAuth()
  const storageKey = accountStorageKey(SAVED_FOODS_STORAGE_KEY, user?.id)
  const [{ items, storageWarning }, setState] = useState(() => readStored(storageKey))
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === storageKey || event.key === null) setState(readStored(storageKey))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey])

  const persist = (next) => {
    try {
      saveWithRoom(storageKey, JSON.stringify(next))
      setState({ items: next, storageWarning: '' })
      return true
    } catch (error) {
      setState((previous) => ({
        ...previous,
        storageWarning: saveFailureMessage(
          error,
          'Your saved meals could not be updated in this browser. Please try again.',
        ),
      }))
      return false
    }
  }
  /** Newest first; refused when invalid, a duplicate id, or over the limit. */
  const addItem = (item) =>
    !Object.keys(validateSavedItem(item)).length &&
    !items.some((existing) => existing.id === item.id) &&
    items.length < SAVED_ITEMS_LIMIT &&
    persist([item, ...items])
  const removeItem = (id) => persist(items.filter((item) => item.id !== id))
  /** Undo of a removal: back in its old place when possible. */
  const restoreItem = (item, index = 0) =>
    items.some((existing) => existing.id === item.id) ||
    persist([...items.slice(0, index), item, ...items.slice(index)])
  return {
    items,
    storageWarning,
    addItem,
    removeItem,
    restoreItem,
    full: items.length >= SAVED_ITEMS_LIMIT,
  }
}
