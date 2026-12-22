// Asks each dining site's robots.txt before reading a menu, so a school that starts
// saying no is left alone the same day without a release. Scripps and Vassar changed
// theirs in December 2026, days after they were checked by hand (docs/DATA_SOURCES.md).
const PRODUCT = 'campusnutritionplanner'
const DAY_MS = 24 * 60 * 60 * 1000 // RFC 9309: do not keep a copy longer than a day
const RETRY_MS = 60 * 60 * 1000
const MAX_CHARS = 512 * 1024

/** The Allow and Disallow rules for this app: its own group if there is one, else "*". */
function parseRobots(text) {
  const groups = new Map()
  let agents = []
  let inRules = false
  for (const line of text.slice(0, MAX_CHARS).split(/\r\n|\r|\n/)) {
    const [, field, value] = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i) ?? []
    if (!field) continue
    const name = field.toLowerCase()
    if (name === 'user-agent') {
      if (inRules) agents = []
      inRules = false
      const agent = value.toLowerCase()
      agents.push(agent)
      if (!groups.has(agent)) groups.set(agent, [])
    } else if (name === 'allow' || name === 'disallow') {
      inRules = true
      // An empty Disallow means "nothing is off limits".
      if (value)
        for (const agent of agents) groups.get(agent).push({ allow: name === 'allow', path: value })
    }
  }
  return groups.get(PRODUCT) ?? groups.get('*') ?? []
}

function matches(pattern, path) {
  const anchored = pattern.endsWith('$')
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split('*')
  if (!path.startsWith(parts[0])) return false
  let from = parts[0].length
  for (const part of parts.slice(1)) {
    const at = path.indexOf(part, from)
    if (at === -1) return false
    from = at + part.length
  }
  if (!anchored) return true
  const last = parts.at(-1)
  return parts.length === 1 ? path === last : path.endsWith(last)
}

/** The longest matching rule decides, and Allow wins a tie (RFC 9309). */
function isAllowed(rules, path) {
  let best = { allow: true, length: -1 }
  for (const { allow, path: pattern } of rules) {
    if (!matches(pattern, path)) continue
    if (pattern.length > best.length || (pattern.length === best.length && allow))
      best = { allow, length: pattern.length }
  }
  return best.allow
}

/**
 * Returns a function that tells whether a URL may be read. A site with no robots.txt
 * sets no rules. One that cannot be read right now does not close the school (Brown's
 * feed host resets the connection for it, on every try); it is asked again in an hour.
 */
function createRobotsCheck({ fetchImpl = fetch, now = () => new Date(), userAgent }) {
  const sites = new Map()

  async function read(origin) {
    try {
      const response = await fetchImpl(`${origin}/robots.txt`, {
        signal: AbortSignal.timeout(4000),
        headers: { Accept: 'text/plain', 'User-Agent': userAgent },
      })
      if (response.status >= 500) return { rules: [], ttl: RETRY_MS }
      return { rules: response.ok ? parseRobots(await response.text()) : [], ttl: DAY_MS }
    } catch {
      return { rules: [], ttl: RETRY_MS }
    }
  }

  return async function mayRead(url) {
    const { origin, pathname, search } = new URL(url)
    let site = sites.get(origin)
    if (!site || site.expiresAt <= now().getTime()) {
      const entry = { expiresAt: Infinity }
      entry.rules = read(origin).then(({ rules, ttl }) => {
        entry.expiresAt = now().getTime() + ttl
        return rules
      })
      sites.set(origin, entry)
      site = entry
    }
    return isAllowed(await site.rules, pathname + search)
  }
}

module.exports = { createRobotsCheck, isAllowed, parseRobots }
