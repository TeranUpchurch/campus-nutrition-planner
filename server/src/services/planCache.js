const { createHash } = require('node:crypto')
const { normalizePlanningContext } = require('../../../shared/planningContext.js')
const { DINING_SCHOOLS } = require('../data/diningSchools')
const { campusDate } = require('./diningService')

/**
 * A short-lived cache of finished plans (plan task R6, AGENT_NOTES issue 47).
 *
 * The same student often asks for the same plan several times in a row (opening
 * the page again, a second tab, a retry). Identical requests within the TTL get the
 * stored plan, without loading menus, running the planner or calling AI, and do not
 * count against the generation limit. Plans depend on the time of day (meals that
 * have ended are skipped), so the TTL is kept short.
 */
function createPlanCache({ ttlMs = 2 * 60 * 1000, maxEntries = 200, now = () => Date.now() } = {}) {
  const entries = new Map()
  return {
    get(key) {
      if (!key) return null
      const entry = entries.get(key)
      if (!entry) return null
      if (entry.expiresAt <= now()) {
        entries.delete(key)
        return null
      }
      // Re-insert so the Map's order is least recently used first.
      entries.delete(key)
      entries.set(key, entry)
      return entry.plan
    },
    set(key, plan) {
      if (!key) return
      entries.delete(key)
      entries.set(key, { plan, expiresAt: now() + ttlMs })
      while (entries.size > maxEntries) entries.delete(entries.keys().next().value)
    },
    get size() {
      return entries.size
    },
  }
}

/**
 * The cache key: a hash of the context as the server normalises it (never a key
 * sent by the browser), the AI choice and, for AI plans, the account. Returns null
 * for a request that does not validate, so it is never cached and the planner
 * reports the error as usual.
 */
function planCacheKey(raw, { aiUserId = null, now = new Date() } = {}) {
  const school = Object.hasOwn(DINING_SCHOOLS, raw?.schoolId) ? DINING_SCHOOLS[raw.schoolId] : null
  if (!school) return null
  let context
  try {
    context = normalizePlanningContext(raw, campusDate(now, school.timezone))
  } catch {
    return null
  }
  return createHash('sha256')
    .update(JSON.stringify({ context, ai: Boolean(aiUserId), user: aiUserId }))
    .digest('hex')
}

module.exports = { createPlanCache, planCacheKey }
