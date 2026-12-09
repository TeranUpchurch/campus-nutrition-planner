// Full browser storage (plan task D5). Old meal plans are the only data the app
// may clear on its own: plans are saved per day, only this week's and the next
// week's are ever shown, and a new plan can always be made. Anything else the
// student entered is never removed automatically.

const PLAN_KEY = /^cnp\.plan\.v1(?:\.user\.[^.]+)?\.date\.(\d{4}-\d{2}-\d{2})$/
const KEEP_PLAN_DAYS = 14
export const STORAGE_FREED_EVENT = 'cnp:storage-freed'
/** Sent after the app saves or removes a key, so device sync notices (plan task D3). */
export const SAVED_EVENT = 'cnp:saved'

/** Tells this page that `key` changed. */
export function announceSaved(key) {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { key } }))
}

export const STORAGE_FULL_MESSAGE =
  'This browser’s storage for this site is full, so this could not be saved. Download a copy of your data from your profile, then remove entries you no longer need.'

/** True when a storage write failed because the browser's quota is used up. */
export function isQuotaError(error) {
  return (
    error?.name === 'QuotaExceededError' ||
    error?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    error?.code === 22 ||
    error?.code === 1014
  )
}

/** The message for a failed save: specific when storage is full. */
export function saveFailureMessage(error, fallback) {
  return isQuotaError(error) ? STORAGE_FULL_MESSAGE : fallback
}

function dayBefore(now, days) {
  const day = new Date(now)
  day.setUTCDate(day.getUTCDate() - days)
  return day.toISOString().slice(0, 10)
}

/** Removes saved meal plans for days more than two weeks ago; returns how many. */
export function clearOldPlans(storage, now = new Date()) {
  const cutoff = dayBefore(now, KEEP_PLAN_DAYS)
  const old = []
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index)
    const match = key && PLAN_KEY.exec(key)
    if (match && match[1] < cutoff) old.push(key)
  }
  for (const key of old) storage.removeItem(key)
  return old.length
}

/**
 * Saves a value. When storage is full, clears old meal plans and tries once
 * more, then tells the page (a toast says what was cleared). Throws the
 * original error when there is still no room.
 */
export function saveWithRoom(key, value, { storage = localStorage, now = new Date() } = {}) {
  try {
    storage.setItem(key, value)
    announceSaved(key)
    return 0
  } catch (error) {
    if (!isQuotaError(error)) throw error
    const freed = clearOldPlans(storage, now)
    if (!freed) throw error
    storage.setItem(key, value)
    announceSaved(key)
    if (typeof window !== 'undefined')
      window.dispatchEvent(new CustomEvent(STORAGE_FREED_EVENT, { detail: { plans: freed } }))
    return freed
  }
}
