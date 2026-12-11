const RECENT_MS = 60000
const ENTRY_SCRIPT = /<script[^>]*type="module"[^>]*src="([^"]*\/assets\/[^"]+\.js)"/

/** The path of the main script in an HTML page, or ''. */
export function entryScriptOf(html) {
  const match = ENTRY_SCRIPT.exec(html || '')
  return match ? new URL(match[1], 'http://x').pathname : ''
}

/**
 * Called when a page's code fails to load as the student opens it. After a
 * deploy, a tab that was already open asks for files from the old build, which
 * are gone; reloading once picks up the new build.
 *
 * It reloads only if the site now serves a different build: a download the
 * browser cancelled because the student is leaving, a weak connection or being
 * offline all fail that check and keep the error. The time of the reload is
 * kept in the history entry (not in storage), so it never loops.
 */
export async function reloadForNewBuild(
  error,
  {
    win = window,
    doc = document,
    now = () => Date.now(),
    fetcher = (...args) => win.fetch(...args),
  } = {},
) {
  const state = win.history.state || {}
  if (now() - (state.cnpBuildReload || 0) < RECENT_MS) throw error
  const running = entryScriptOf(doc.documentElement.outerHTML)
  let live = ''
  try {
    const response = await fetcher('/', { cache: 'no-store', credentials: 'same-origin' })
    if (response.ok) live = entryScriptOf(await response.text())
  } catch {
    throw error
  }
  if (!running || !live || running === live) throw error
  win.history.replaceState({ ...state, cnpBuildReload: now() }, '')
  win.location.reload()
  // Keep showing "Loading…" until the reload replaces the page.
  return new Promise(() => {})
}

/**
 * Loads a page's code, trying once more after a short pause. A download can fail
 * once on a weak connection (or a browser can drop a stylesheet it was still
 * fetching) while a second try works, so a student sees the page instead of the
 * error screen. A second failure goes on to the new-build check above.
 */
export function loadWithRetry(
  load,
  { wait = (ms) => new Promise((done) => setTimeout(done, ms)) } = {},
) {
  return load().catch(() => wait(400).then(load))
}
