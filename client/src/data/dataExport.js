import { accountStorageKey } from './accountStorage.js'

// Everything the app keeps per account or guest in this browser. Device-wide
// settings (theme, chosen school) are included once, unprefixed.
const ACCOUNT_KEYS = {
  foodLog: 'cnp.foodLog.v1',
  profile: 'cnp.profile.v1',
  schedule: 'cnp.schedule.v1',
  mealPlan: 'cnp.plan.v1',
  savedFoods: 'cnp.savedFoods.v1',
  water: 'cnp.water.v1',
  notes: 'cnp.notes.v1',
  weight: 'cnp.weight.v1',
  activity: 'cnp.exercise.v1',
}
const DEVICE_KEYS = { school: 'cnp.school.v1', theme: 'cnp.theme.v1' }

function read(storage, key) {
  const raw = storage.getItem(key)
  if (raw === null) return undefined
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

/**
 * A copy of this browser's data for the signed-in account or the guest, to
 * download as JSON (read-only: nothing is changed or sent anywhere).
 */
export function buildDataExport(storage, userId, exportedAt) {
  const data = {}
  for (const [name, key] of Object.entries(ACCOUNT_KEYS)) {
    const value = read(storage, accountStorageKey(key, userId))
    if (value !== undefined) data[name] = value
  }
  // Meal plans are saved one per day (`<key>.date.<day>`).
  const planPrefix = accountStorageKey(ACCOUNT_KEYS.mealPlan, userId) + '.date.'
  const plans = {}
  for (let index = 0; index < (storage.length ?? 0); index++) {
    const key = storage.key(index)
    if (key?.startsWith(planPrefix)) plans[key.slice(planPrefix.length)] = read(storage, key)
  }
  if (Object.keys(plans).length) data.mealPlans = plans
  for (const [name, key] of Object.entries(DEVICE_KEYS)) {
    const value = read(storage, key)
    if (value !== undefined) data[name] = value
  }
  return {
    app: 'Campus Nutrition Planner',
    exportedAt,
    owner: userId ? 'signed-in account' : 'guest',
    data,
  }
}

export function exportFileName(exportedAt) {
  return `campus-nutrition-data-${exportedAt.slice(0, 10)}.json`
}
