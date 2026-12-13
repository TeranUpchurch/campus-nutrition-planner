import { useStoredState } from '@/hooks/useStoredState'
import { WEIGHT_STORAGE_KEY, readWeight, withWeight, withoutWeight } from '@shared/weight'

const MESSAGES = {
  unavailable: 'Browser storage is unavailable. Weights cannot be saved.',
  failed: 'Your weight could not be saved in this browser. Please try again.',
}

/** The weight log for the account or guest. */
export function useWeight() {
  const [state, save, latest] = useStoredState(
    WEIGHT_STORAGE_KEY,
    readWeight,
    ({ unit, days }) => ({ unit, days }),
    MESSAGES,
  )
  return {
    ...state,
    /** Saves a day's weight in kg; false when nothing was saved. */
    saveWeight: (date, kg, today) => {
      const days = withWeight(latest.current.days, date, kg, today)
      return days ? save({ ...latest.current, days }) : false
    },
    removeWeight: (date) =>
      save({ ...latest.current, days: withoutWeight(latest.current.days, date) }),
    setUnit: (unit) => save({ ...latest.current, unit }),
  }
}
