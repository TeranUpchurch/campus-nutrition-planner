/** Preserve existing guest data without assigning it to a newly created account. */
export function accountStorageKey(baseKey, userId) {
  return userId ? `${baseKey}.user.${userId}` : baseKey
}
