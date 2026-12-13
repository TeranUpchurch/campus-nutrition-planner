import { useStoredState } from '@/hooks/useStoredState'
import { EXERCISE_LIMIT, EXERCISE_STORAGE_KEY, readExercise } from '@shared/exercise'

const MESSAGES = {
  unavailable: 'Browser storage is unavailable. Activities cannot be saved.',
  failed: 'Your activity could not be saved in this browser. Please try again.',
}

/** The activity log for the account or guest. */
export function useExercise() {
  const [{ items, storageWarning }, save, latest] = useStoredState(
    EXERCISE_STORAGE_KEY,
    readExercise,
    (state) => state.items,
    MESSAGES,
  )
  const current = () => latest.current.items
  return {
    items,
    storageWarning,
    full: items.length >= EXERCISE_LIMIT,
    addItem: (item) => save({ items: [...current(), item] }),
    removeItem: (id) => save({ items: current().filter((item) => item.id !== id) }),
    restoreItem: (item, index) => {
      const rest = current().filter((other) => other.id !== item.id)
      return save({ items: [...rest.slice(0, index), item, ...rest.slice(index)] })
    },
  }
}
