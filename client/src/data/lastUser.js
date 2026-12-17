/**
 * Who was last signed in on this browser: id, name and email, never a password
 * or session. When the "who is signed in?" check cannot reach the server (down,
 * or a very slow network), the app keeps showing that account's entries instead
 * of an empty guest view, so nothing a student logs meanwhile lands in the
 * guest's storage (AGENT_NOTES issue 25). Signing out, deleting the account or
 * the server answering "nobody" forgets it.
 */
export const LAST_USER_KEY = 'cnp.lastUser.v1'

export function readLastUser(storage) {
  try {
    const value = JSON.parse(storage.getItem(LAST_USER_KEY))
    if (!value || typeof value.id !== 'string' || !value.id) return null
    return {
      id: value.id,
      name: typeof value.name === 'string' ? value.name : '',
      email: typeof value.email === 'string' ? value.email : '',
    }
  } catch {
    return null
  }
}

export function rememberUser(storage, user) {
  try {
    if (!user?.id) return storage.removeItem(LAST_USER_KEY)
    storage.setItem(
      LAST_USER_KEY,
      JSON.stringify({ id: user.id, name: user.name ?? '', email: user.email ?? '' }),
    )
  } catch {
    // Without storage the app simply falls back to the guest view, as before.
  }
}
