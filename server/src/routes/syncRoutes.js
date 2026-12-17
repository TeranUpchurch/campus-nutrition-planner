const express = require('express')
const { rateLimit } = require('express-rate-limit')
const env = require('../config/env')
const { createRequireAuth } = require('../middleware/auth')
const { requireTrustedWrite } = require('../middleware/requireTrustedWrite')
const syncStore = require('../services/syncStore')
const {
  SYNC_RECORDS_PER_ACCOUNT,
  checkSyncRecord,
  oldestSyncedDay,
} = require('../../../shared/syncRecords.js')

const PAGE_SIZE = 500
const MAX_CHANGES = 200
// A device clock may run a little fast; one set far ahead must not win every conflict.
const CLOCK_SLACK_MS = 5 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000

/**
 * Device sync (docs/SYNC_DESIGN.md), mounted at /api/sync:
 * - GET  /status           { enabled }
 * - GET  /?after=<seq>     the account's records changed after `seq`, oldest first
 * - POST /  { changes }    stores each change unless a newer one is stored
 * - DELETE /               removes the account's whole server copy
 *
 * Signed-in students only, and each request only ever touches the session's own
 * account. Off unless SYNC_ENABLED (then everything but /status is a 404).
 */
function createSyncRouter({
  store = syncStore,
  authorize = createRequireAuth(),
  enabled = env.SYNC_ENABLED,
  now = () => new Date(),
  recordLimit = SYNC_RECORDS_PER_ACCOUNT,
  accountLimit = 120,
} = {}) {
  const router = express.Router()
  const addressLimiter = rateLimit({
    windowMs: 60000,
    limit: 240,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Please wait a minute and try again.' },
  })
  const accountLimiter = rateLimit({
    windowMs: 60000,
    limit: accountLimit,
    keyGenerator: (req) => `sync:${req.user.id}`,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Syncing paused for a minute. Your entries are safe in this browser.' },
  })

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  router.get('/status', (req, res) => res.json({ enabled }))
  router.use((req, res, next) => {
    if (!enabled) return res.status(404).json({ message: 'Sync is not available.' })
    next()
  })
  router.use(addressLimiter)
  const signedIn = [
    (req, res, next) => authorize(req, res, next),
    (req, res, next) => accountLimiter(req, res, next),
    async (req, res, next) => {
      await store.ready()
      next()
    },
  ]
  // Dated entries older than the history cap leave the server copy.
  const today = () => new Date(now().getTime() + 14 * HOUR_MS).toISOString().slice(0, 10)
  const prune = (userId) => store.pruneBefore(userId, oldestSyncedDay(today()))

  router.get('/', ...signedIn, async (req, res) => {
    const after = Number(req.query.after ?? 0)
    if (!Number.isSafeInteger(after) || after < 0)
      return res.status(400).json({ message: 'after must be a whole number of 0 or more.' })
    await prune(req.user.id)
    const records = await store.listAfter(req.user.id, after, PAGE_SIZE + 1)
    const more = records.length > PAGE_SIZE
    const page = records.slice(0, PAGE_SIZE)
    const cursor = page.length ? page[page.length - 1].seq : Math.max(after, 0)
    res.json({ records: page.map(publicRecord), cursor, more })
  })

  router.post(
    '/',
    requireTrustedWrite(),
    express.json({ limit: '1mb' }),
    ...signedIn,
    async (req, res) => {
      const changes = req.body?.changes
      if (!Array.isArray(changes) || changes.length === 0 || changes.length > MAX_CHANGES)
        return res
          .status(400)
          .json({ message: `Send between 1 and ${MAX_CHANGES} changes at a time.` })
      const userId = req.user.id
      const day = today()
      const latest = now().getTime() + CLOCK_SLACK_MS
      let live = null
      const results = []
      for (const change of changes) {
        const { kind, recordId } = change ?? {}
        const checked = checkSyncRecord(kind, recordId, change?.data ?? null, { today: day })
        if (checked.error) {
          results.push({ kind, recordId, status: 'refused', reason: checked.error })
          continue
        }
        // `live` is counted once, on the first new entry, then kept current: an edit of a
        // live entry adds nothing, a deletion of one frees a place. Before it is counted,
        // deletions need no lookup, since the count will already reflect them.
        let wasLive = false
        if (checked.data !== null || live !== null) {
          if (checked.data !== null) live ??= await store.countLive(userId)
          wasLive = (await store.find(userId, kind, recordId))?.data != null
          if (checked.data !== null && !wasLive && live >= recordLimit) {
            results.push({ kind, recordId, status: 'refused', reason: 'full' })
            continue
          }
        }
        const sent = Date.parse(change.changedAt)
        const changedAt = new Date(Number.isFinite(sent) ? Math.min(sent, latest) : now().getTime())
        const seq = await store.nextSeq(userId)
        const stored = await store.putIfNewer(userId, {
          kind,
          recordId,
          day: checked.day,
          data: checked.data,
          changedAt,
          seq,
        })
        if (stored) {
          if (live !== null && checked.data !== null && !wasLive) live++
          if (live !== null && checked.data === null && wasLive) live--
          results.push({
            kind,
            recordId,
            status: 'accepted',
            seq,
            changedAt: changedAt.toISOString(),
          })
        } else {
          const kept = await store.find(userId, kind, recordId)
          results.push({ kind, recordId, status: 'kept-newer', record: kept && publicRecord(kept) })
        }
      }
      // The account may have been deleted from another device while this loop ran,
      // after its data was swept: remove what this push wrote so nothing is left behind.
      if (!(await store.accountExists(userId))) await store.deleteAccountData(userId)
      res.json({ results })
    },
  )

  router.delete('/', requireTrustedWrite(), ...signedIn, async (req, res) => {
    await store.deleteAll(req.user.id)
    res.status(204).end()
  })

  return router
}

function publicRecord(record) {
  return {
    kind: record.kind,
    recordId: record.recordId,
    data: record.data ?? null,
    changedAt: new Date(record.changedAt).toISOString(),
    seq: record.seq,
  }
}

module.exports = { createSyncRouter }
