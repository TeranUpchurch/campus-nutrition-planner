/** Preserve existing guest data without assigning it to a newly created account. */
export function accountStorageKey(baseKey, userId) {
  return userId ? `${baseKey}.user.${userId}` : baseKey
}

/**
 * Removes everything this browser saved for one account (plan task S17): keys
 * like `cnp.foodLog.v1.user.<id>` and `cnp.plan.v1.user.<id>.date.<day>`. Guest
 * data, other accounts and device settings (theme, school) stay. Returns the
 * number of entries removed.
 */
export function removeAccountData(storage, userId) {
  if (!userId) return 0
  const marker = `.user.${userId}`
  const keys = []
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index)
    if (!key?.startsWith('cnp.')) continue
    const at = key.indexOf(marker)
    const after = key.charAt(at + marker.length)
    if (at > 0 && (after === '' || after === '.')) keys.push(key)
  }
  for (const key of keys) storage.removeItem(key)
  return keys.length
}
