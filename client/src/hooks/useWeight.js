import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import useAuth from '@/hooks/useAuth'
import { accountStorageKey } from '@/data/accountStorage'
import { WEIGHT_STORAGE_KEY, readWeight, withWeight, withoutWeight } from '@shared/weight'
import { saveFailureMessage, saveWithRoom } from '@/data/storageSpace'

function readStored(storageKey) {
  try {
    return readWeight(localStorage.getItem(storageKey))
  } catch {
    return {
      unit: 'kg',
      days: {},
      storageWarning: 'Browser storage is unavailable. Weights cannot be saved.',
    }
  }
}

/** The weight log for the account or guest (plan task M10). */
export function useWeight() {
  const { user } = useAuth()
  const storageKey = accountStorageKey(WEIGHT_STORAGE_KEY, user?.id)
  const [state, setState] = useState(() => readStored(storageKey))
  // Undo runs later from a toast, so changes start from the latest weights.
  const latest = useRef(state)
  useLayoutEffect(() => {
    latest.current = state
  }, [state])
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === storageKey || event.key === null) setState(readStored(storageKey))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey])
  const persist = (next) => {
    try {
      saveWithRoom(storageKey, JSON.stringify({ unit: next.unit, days: next.days }))
      latest.current = { ...next, storageWarning: '' }
      setState(latest.current)
      return true
    } catch (error) {
      setState((previous) => ({
        ...previous,
        storageWarning: saveFailureMessage(
          error,
          'Your weight could not be saved in this browser. Please try again.',
        ),
      }))
      return false
    }
  }
  return {
    ...state,
    /** Saves a day's weight in kg; false when nothing was saved. */
    saveWeight: (date, kg, today) => {
      const days = withWeight(latest.current.days, date, kg, today)
      return days ? persist({ ...latest.current, days }) : false
    },
    removeWeight: (date) =>
      persist({ ...latest.current, days: withoutWeight(latest.current.days, date) }),
    setUnit: (unit) => persist({ ...latest.current, unit }),
  }
}
