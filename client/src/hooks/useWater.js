import { useStoredState } from '@/hooks/useStoredState'
import { WATER_STORAGE_KEY, changeCups, readWater } from '@shared/water'

const MESSAGES = {
  unavailable: 'Browser storage is unavailable. Water cannot be saved.',
  failed: 'Water could not be saved in this browser. Please try again.',
}

/** Cups of water per day for the account or guest. */
export function useWater() {
  const [{ days, storageWarning }, save, latest] = useStoredState(
    WATER_STORAGE_KEY,
    readWater,
    (state) => state.days,
    MESSAGES,
  )
  /** Adds (or with a negative delta removes) cups; false when nothing was saved. */
  const change = (date, delta, today) => {
    const next = changeCups(latest.current.days, date, delta, today)
    return next ? save({ days: next }) : false
  }
  return { days, storageWarning, change }
}
