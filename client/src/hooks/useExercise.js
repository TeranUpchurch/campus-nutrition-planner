import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import useAuth from '@/hooks/useAuth'
import { accountStorageKey } from '@/data/accountStorage'
import { EXERCISE_LIMIT, EXERCISE_STORAGE_KEY, readExercise } from '@shared/exercise'
import { saveFailureMessage, saveWithRoom } from '@/data/storageSpace'

function readStored(storageKey) {
  try {
    return readExercise(localStorage.getItem(storageKey))
  } catch {
    return {
      items: [],
      storageWarning: 'Browser storage is unavailable. Activities cannot be saved.',
    }
  }
}

/** The activity log for the account or guest (plan task M11). */
export function useExercise() {
  const { user } = useAuth()
  const storageKey = accountStorageKey(EXERCISE_STORAGE_KEY, user?.id)
  const [{ items, storageWarning }, setState] = useState(() => readStored(storageKey))
  // Undo runs later from a toast, so changes start from the latest list, not
  // the one the toast was created with.
  const latest = useRef(items)
  useLayoutEffect(() => {
    latest.current = items
  }, [items])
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
      latest.current = next
      setState({ items: next, storageWarning: '' })
      return true
    } catch (error) {
      setState((previous) => ({
        ...previous,
        storageWarning: saveFailureMessage(
          error,
          'Your activity could not be saved in this browser. Please try again.',
        ),
      }))
      return false
    }
  }
  return {
    items,
    storageWarning,
    full: items.length >= EXERCISE_LIMIT,
    addItem: (item) => persist([...latest.current, item]),
    removeItem: (id) => persist(latest.current.filter((item) => item.id !== id)),
    restoreItem: (item, index) => {
      const rest = latest.current.filter((other) => other.id !== item.id)
      return persist([...rest.slice(0, index), item, ...rest.slice(index)])
    },
  }
}
