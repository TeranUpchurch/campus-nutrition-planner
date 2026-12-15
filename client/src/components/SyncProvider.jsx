import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import useAuth from '@/hooks/useAuth'
import api from '@/services/api'
import { SyncContext } from '@/data/syncContext'
import { SAVED_EVENT, announceSaved, isQuotaError } from '@/data/storageSpace'
import { removeAccountData } from '@/data/accountStorage'
import {
  applyRecord,
  confirmChange,
  addGuestEntries,
  answerGuest,
  finishGuestImport,
  guestEntryCount,
  markChanges,
  shouldAskAboutGuest,
  pendingChanges,
  readSyncState,
  syncedBase,
  writeSyncState,
} from '@/data/sync'
import { onPageReturn } from '@/utils/onPageReturn'

const PUSH_DELAY_MS = 3000
const POLL_MS = 2 * 60 * 1000
const FULL_PULL_MS = 24 * 60 * 60 * 1000
const BATCH = 100
const KEEPALIVE_BYTES = 60000

function readStoredSyncTime(userId) {
  try {
    return readSyncState(window.localStorage, userId).lastSyncedAt
  } catch {
    return ''
  }
}

/** The device's date, YYYY-MM-DD (the 90-day cap is measured from it). */
function localToday(now = new Date()) {
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

/**
 * Runs `task` while no other tab of this site syncs the same account (Web
 * Locks); without the API, tasks of this tab still run one at a time.
 */
function createLock(name) {
  let chain = Promise.resolve()
  return (task) => {
    if (typeof navigator !== 'undefined' && navigator.locks?.request)
      return navigator.locks.request(name, task)
    const run = chain.then(task, task)
    chain = run.catch(() => {})
    return run
  }
}

/**
 * Device sync for signed-in students (docs/SYNC_DESIGN.md).
 * Saving never waits on the network: entries are saved in the browser as
 * before, marked as changed, and sent a few seconds later; other devices'
 * changes are pulled on sign-in, on returning to the tab and every few minutes.
 * Does nothing unless the server has sync turned on.
 */
export default function SyncProvider({ children }) {
  const { user, registerSync } = useAuth()
  const userId = user?.id ?? ''
  const [enabled, setEnabled] = useState(false)
  // Keyed by account in App.jsx, so this starts fresh for each account.
  const [status, setStatus] = useState(() => ({
    syncing: false,
    lastSyncedAt: userId ? readStoredSyncTime(userId) : '',
    problem: '',
    guestCount: 0,
  }))
  const runRef = useRef(null)
  const lockRef = useRef(null)
  // Set while signing out: timers, polls and returning to the tab start no sync.
  const closing = useRef(false)

  useEffect(() => {
    if (!userId) return undefined
    let active = true
    api
      .get('/sync/status')
      .then(({ data }) => active && setEnabled(data?.enabled === true))
      .catch(() => active && setEnabled(false))
    return () => {
      active = false
    }
  }, [userId])

  useEffect(() => {
    if (!userId || !enabled) return undefined
    let stopped = false
    let timer = 0
    const lock = createLock(`cnp-sync-${userId}`)
    const storage = window.localStorage

    const tell = (keys) => {
      for (const key of keys) window.dispatchEvent(new StorageEvent('storage', { key }))
    }

    // `final`: the last send before signing out. It skips the pull: other devices'
    // changes arrive at the next sign-in.
    const run = ({ keepalive = false, final = false } = {}) =>
      lock(async () => {
        if (stopped || (closing.current && !final)) return
        setStatus((current) => ({ ...current, syncing: true }))
        const changedKeys = new Set()
        try {
          const now = new Date()
          const today = localToday(now)
          const state = markChanges(storage, userId, { today, now: now.toISOString() })
          // Notes edits made while waiting on the network, before anything is applied.
          const catchUp = () =>
            markChanges(storage, userId, { today, now: new Date().toISOString(), state })
          if (!keepalive && !final) {
            // Pull, including from the start once a day (see docs/API.md).
            const full =
              !state.lastFullPullAt || now - new Date(state.lastFullPullAt) > FULL_PULL_MS
            let after = full ? 0 : state.cursor
            for (;;) {
              const { data } = await api.get('/sync', { params: { after } })
              catchUp()
              for (const record of data.records) {
                const key = applyRecord(storage, userId, state, record, { today })
                if (key) changedKeys.add(key)
              }
              after = data.cursor
              state.cursor = Math.max(state.cursor, data.cursor)
              if (!data.more) break
            }
            if (full) state.lastFullPullAt = now.toISOString()
            writeSyncState(storage, userId, state)
          }
          const changes = pendingChanges(storage, userId, state, { today })
          for (let start = 0; start < changes.length; start += BATCH) {
            const batch = changes.slice(start, start + BATCH)
            // A closing page may send only a small request; the rest waits for next time.
            if (keepalive && JSON.stringify(batch).length > KEEPALIVE_BYTES) break
            const { data } = await api.post('/sync', { changes: batch }, { keepalive })
            catchUp()
            data.results.forEach((result, index) => {
              const sent = batch[index]
              if (result.status === 'accepted') confirmChange(state, sent, { today })
              else if (result.status === 'kept-newer' && result.record) {
                // Another device's newer edit: take it, and stop sending ours.
                delete state.pending[`${sent.kind}:${sent.recordId}`]
                const key = applyRecord(storage, userId, state, result.record, { today })
                if (key) changedKeys.add(key)
              } else if (result.status === 'refused') {
                // The server will never take this version; keep it in the browser only.
                delete state.pending[`${sent.kind}:${sent.recordId}`]
              }
            })
            writeSyncState(storage, userId, state)
          }
          state.lastSyncedAt = new Date().toISOString()
          writeSyncState(storage, userId, state)
          // Guest entries added to the account have synced: their old keys go.
          for (const key of finishGuestImport(storage, userId)) changedKeys.add(key)
          const guestCount = shouldAskAboutGuest(storage, userId, {
            today,
            now: new Date().toISOString(),
          })
            ? guestEntryCount(storage, today)
            : 0
          if (!stopped)
            setStatus({ syncing: false, lastSyncedAt: state.lastSyncedAt, problem: '', guestCount })
        } catch (error) {
          // offline: tried again on reconnecting; storage: this browser is full;
          // busy: rate limited for a minute; error: anything else.
          const problem = isQuotaError(error)
            ? 'storage'
            : error?.kind === 'offline' || error?.kind === 'timeout' || !navigator.onLine
              ? 'offline'
              : error?.status === 429
                ? 'busy'
                : 'error'
          if (!stopped) setStatus((current) => ({ ...current, syncing: false, problem }))
        } finally {
          tell(changedKeys)
        }
      })
    runRef.current = run
    lockRef.current = lock

    const later = () => {
      clearTimeout(timer)
      timer = setTimeout(() => run(), PUSH_DELAY_MS)
    }
    const onSaved = (event) => {
      const base = syncedBase(event.detail?.key, userId)
      if (!base) return
      // The edit time is now, even if the lock makes the marking wait.
      const now = new Date()
      lock(() => {
        writeSyncState(
          storage,
          userId,
          markChanges(storage, userId, {
            today: localToday(now),
            now: now.toISOString(),
            bases: [base],
          }),
        )
      })
      later()
    }
    const onHide = () => {
      if (
        document.visibilityState === 'hidden' &&
        Object.keys(readSyncState(storage, userId).pending).length
      )
        run({ keepalive: true })
    }
    const onOnline = () => run()
    window.addEventListener(SAVED_EVENT, onSaved)
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onHide)
    const stopReturn = onPageReturn(() => run(), { minIntervalMs: 60000 })
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') run()
    }, POLL_MS)
    run()
    return () => {
      stopped = true
      runRef.current = null
      lockRef.current = null
      clearTimeout(timer)
      clearInterval(poll)
      stopReturn()
      window.removeEventListener(SAVED_EVENT, onSaved)
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [userId, enabled])

  // Signing out (AuthProvider) waits for a sync in progress and, with `send`, sends
  // the changes still waiting; it returns how many the account has not received.
  useEffect(() => {
    if (!userId || !registerSync) return undefined
    return registerSync({
      finish: async ({ send = true } = {}) => {
        closing.current = true
        const run = runRef.current
        // Sync is off or not started yet: no change was marked for sending.
        if (!run) return 0
        if (send) await run({ final: true })
        else await lockRef.current?.(() => {})
        try {
          return Object.keys(readSyncState(window.localStorage, userId).pending).length
        } catch {
          return 0
        }
      },
      resume: () => {
        closing.current = false
      },
    })
  }, [userId, registerSync])

  const syncNow = useCallback(() => runRef.current?.() ?? Promise.resolve(), [])

  /** The guest entries card's answers: 'add', 'later' or 'never'. */
  const answerGuestCard = useCallback(
    async (answer) => {
      const lock = lockRef.current
      if (!lock) return
      await lock(() => {
        const storage = window.localStorage
        if (answer === 'add') {
          const now = new Date()
          const keys = addGuestEntries(storage, userId, {
            today: localToday(now),
            now: now.toISOString(),
          })
          for (const key of keys) announceSaved(key)
        } else answerGuest(storage, userId, answer, { now: new Date().toISOString() })
      })
      setStatus((current) => ({ ...current, guestCount: 0 }))
      if (answer === 'add') await runRef.current?.()
    },
    [userId],
  )

  /**
   * Deletes the account's server copy and this browser's entries for it.
   * Other devices keep theirs and send only new changes.
   */
  const deleteSyncedData = useCallback(async () => {
    const run = async () => {
      await api.delete('/sync')
      removeAccountData(window.localStorage, userId)
      window.dispatchEvent(new StorageEvent('storage', { key: null }))
    }
    const lock = lockRef.current
    await (lock ? lock(run) : run())
    setStatus((current) => ({ ...current, lastSyncedAt: '', problem: '' }))
  }, [userId])

  /** Every record in the account's server copy, for "Download my data". */
  const fetchServerCopy = useCallback(async () => {
    const records = []
    let after = 0
    for (;;) {
      const { data } = await api.get('/sync', { params: { after } })
      records.push(...data.records)
      after = data.cursor
      if (!data.more) return records
    }
  }, [])

  const value = useMemo(
    () => ({
      enabled: Boolean(userId) && enabled,
      ...status,
      syncNow,
      answerGuestCard,
      deleteSyncedData,
      fetchServerCopy,
    }),
    [userId, enabled, status, syncNow, answerGuestCard, deleteSyncedData, fetchServerCopy],
  )
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}
