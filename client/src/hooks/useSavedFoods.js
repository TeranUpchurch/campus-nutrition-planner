import { useStoredState } from '@/hooks/useStoredState'
import {
  SAVED_FOODS_STORAGE_KEY,
  SAVED_ITEMS_LIMIT,
  readSavedFoods,
  validateSavedItem,
} from '@shared/savedFoods'

const MESSAGES = {
  unavailable: 'Browser storage is unavailable. Meals cannot be saved.',
  failed: 'Your saved meals could not be updated in this browser. Please try again.',
}

/**
 * Saved meals and starred foods for the signed-in account, or the guest. Like
 * the food log, each account has its own key and guest items are never moved
 * into an account. Every change returns false when nothing was saved.
 */
export function useSavedFoods() {
  const [{ items, storageWarning }, save, latest] = useStoredState(
    SAVED_FOODS_STORAGE_KEY,
    readSavedFoods,
    (state) => state.items,
    MESSAGES,
  )
  const current = () => latest.current.items
  return {
    items,
    storageWarning,
    full: items.length >= SAVED_ITEMS_LIMIT,
    /** Newest first; refused when invalid, a duplicate id, or over the limit. */
    addItem: (item) =>
      !Object.keys(validateSavedItem(item)).length &&
      !current().some((existing) => existing.id === item.id) &&
      current().length < SAVED_ITEMS_LIMIT &&
      save({ items: [item, ...current()] }),
    removeItem: (id) => save({ items: current().filter((item) => item.id !== id) }),
    /** Undo of a removal: back in its old place when possible. */
    restoreItem: (item, index = 0) =>
      current().some((existing) => existing.id === item.id) ||
      save({ items: [...current().slice(0, index), item, ...current().slice(index)] }),
  }
}
