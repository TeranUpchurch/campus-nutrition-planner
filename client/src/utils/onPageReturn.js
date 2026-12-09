/**
 * Run `callback` when the user comes back to this tab (it becomes visible or
 * the window regains focus), but at most once every `minIntervalMs`.
 *
 * Switching tabs or apps fires focus/visibility events constantly; refreshing on
 * each one floods the free API instance and can surface error popovers
 * (AGENT_NOTES issues 6 and 26). The caller is assumed to have just loaded its
 * data, so the first return within `minIntervalMs` is ignored too.
 *
 * Returns an unsubscribe function. `doc`, `win` and `now` are injectable for tests.
 */
export function onPageReturn(
  callback,
  {
    minIntervalMs = 60000,
    now = () => Date.now(),
    doc = globalThis.document,
    win = globalThis.window,
  } = {},
) {
  let lastRun = now()
  const handle = () => {
    if (doc?.visibilityState === 'hidden') return
    if (now() - lastRun < minIntervalMs) return
    lastRun = now()
    callback()
  }
  doc?.addEventListener('visibilitychange', handle)
  win?.addEventListener('focus', handle)
  return () => {
    doc?.removeEventListener('visibilitychange', handle)
    win?.removeEventListener('focus', handle)
  }
}

/** True when the page is in the background (no document = treat as visible). */
export function pageIsHidden(doc = globalThis.document) {
  return doc?.visibilityState === 'hidden'
}
