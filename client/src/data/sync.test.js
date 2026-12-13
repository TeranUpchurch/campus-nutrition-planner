import assert from 'node:assert/strict'
import test from 'node:test'
import {
  NEVER_SYNCED,
  applyRecord,
  confirmChange,
  fingerprint,
  markChanges,
  pendingChanges,
  readSyncState,
  writeSyncState,
  addGuestEntries,
  answerGuest,
  finishGuestImport,
  guestEntryCount,
  shouldAskAboutGuest,
} from './sync.js'
import { readFoodLog } from '../../../shared/foodLog.js'

const USER = 'u1'
const today = '2026-12-08'
const key = (base) => `${base}.user.${USER}`

function memoryStorage() {
  const map = new Map()
  return {
    map,
    getItem: (name) => (map.has(name) ? map.get(name) : null),
    setItem: (name, value) => map.set(name, String(value)),
    removeItem: (name) => map.delete(name),
    json: (base) => JSON.parse(map.get(key(base)) ?? 'null'),
  }
}

/** The server's rules (routes/syncRoutes.js): later edit wins, ties keep the stored one. */
function fakeServer() {
  const records = new Map()
  let seq = 0
  return {
    records,
    push(changes) {
      return changes.map((change) => {
        const at = `${change.kind}:${change.recordId}`
        const stored = records.get(at)
        if (stored && !(stored.changedAt < change.changedAt))
          return { ...change, status: 'kept-newer', record: stored }
        const record = { ...structuredClone(change), seq: ++seq }
        records.set(at, record)
        return { ...change, status: 'accepted', seq: record.seq }
      })
    },
    pull: (after) =>
      [...records.values()].filter((r) => r.seq > after).sort((a, b) => a.seq - b.seq),
  }
}

/** One full sync round of a device, as SyncProvider does it: mark, pull, push. */
function syncRound(storage, server, now) {
  let state = markChanges(storage, USER, { today, now })
  for (const record of server.pull(state.cursor)) {
    applyRecord(storage, USER, state, record, { today })
    state.cursor = Math.max(state.cursor, record.seq)
  }
  const results = server.push(pendingChanges(storage, USER, state, { today }))
  for (const result of results) {
    if (result.status === 'accepted') confirmChange(state, result, { today })
    else applyRecord(storage, USER, state, result.record, { today })
  }
  state.lastSyncedAt = now
  writeSyncState(storage, USER, state)
  return results
}

const food = (id, name, extra = {}) => ({
  id,
  name,
  date: today,
  meal: 'lunch',
  source: 'manual',
  servings: 1,
  serving: '1 bowl',
  ingredients: '',
  nutrients: { calories: 300 },
  ...extra,
})

test('fingerprints ignore key order and notice any change', () => {
  assert.equal(fingerprint({ a: 1, b: [1, 2] }), fingerprint({ b: [1, 2], a: 1 }))
  assert.notEqual(fingerprint({ a: 1 }), fingerprint({ a: 2 }))
})

test('a first sync uploads existing entries as oldest-possible', () => {
  const laptop = memoryStorage()
  laptop.setItem(key('cnp.foodLog.v1'), JSON.stringify([food('f1', 'Rice bowl')]))
  laptop.setItem(key('cnp.water.v1'), JSON.stringify({ [today]: 3 }))
  const state = markChanges(laptop, USER, { today, now: '2026-12-08T10:00:00.000Z' })
  assert.deepEqual(state.pending, { 'food:f1': NEVER_SYNCED, [`water:${today}`]: NEVER_SYNCED })
  const server = fakeServer()
  syncRound(laptop, server, '2026-12-08T10:00:00.000Z')
  assert.equal(server.records.size, 2)
  const after = readSyncState(laptop, USER)
  assert.deepEqual(after.pending, {})
  assert.equal(Object.keys(after.known).length, 2)
})

test('entries reach a second device in the exact format the app stores', () => {
  const server = fakeServer()
  const laptop = memoryStorage()
  const phone = memoryStorage()
  laptop.setItem(key('cnp.foodLog.v1'), JSON.stringify([food('f1', 'Rice bowl')]))
  laptop.setItem(key('cnp.water.v1'), JSON.stringify({ [today]: 3 }))
  laptop.setItem(key('cnp.weight.v1'), JSON.stringify({ unit: 'lb', days: { [today]: 70 } }))
  laptop.setItem(key('cnp.notes.v1'), JSON.stringify({ [today]: 'Felt good' }))
  laptop.setItem(key('cnp.profile.v1'), JSON.stringify({ age: 19, sex: 'female' }))
  syncRound(laptop, server, '2026-12-08T10:00:00.000Z')
  syncRound(phone, server, '2026-12-08T10:01:00.000Z')
  // Entries arrive as the app's own reader returns them (normalized).
  assert.deepEqual(
    phone.json('cnp.foodLog.v1'),
    readFoodLog(laptop.getItem(key('cnp.foodLog.v1'))).entries,
  )
  assert.deepEqual(phone.json('cnp.water.v1'), { [today]: 3 })
  assert.deepEqual(phone.json('cnp.weight.v1'), { unit: 'lb', days: { [today]: 70 } })
  assert.deepEqual(phone.json('cnp.notes.v1'), { [today]: 'Felt good' })
  assert.equal(phone.json('cnp.profile.v1').age, 19)
  // Nothing is sent back: the phone already has what the server has.
  assert.deepEqual(syncRound(phone, server, '2026-12-08T10:02:00.000Z'), [])
})

test('edits and deletions on one device reach the other', () => {
  const server = fakeServer()
  const laptop = memoryStorage()
  const phone = memoryStorage()
  laptop.setItem(key('cnp.foodLog.v1'), JSON.stringify([food('f1', 'Rice'), food('f2', 'Tea')]))
  syncRound(laptop, server, '2026-12-08T10:00:00.000Z')
  syncRound(phone, server, '2026-12-08T10:01:00.000Z')
  // The phone renames one entry and deletes the other.
  phone.setItem(key('cnp.foodLog.v1'), JSON.stringify([food('f1', 'Fried rice')]))
  syncRound(phone, server, '2026-12-08T11:00:00.000Z')
  syncRound(laptop, server, '2026-12-08T11:01:00.000Z')
  assert.deepEqual(
    laptop.json('cnp.foodLog.v1').map((entry) => entry.name),
    ['Fried rice'],
  )
})

test('the later edit wins in both directions', () => {
  const server = fakeServer()
  const laptop = memoryStorage()
  const phone = memoryStorage()
  laptop.setItem(key('cnp.water.v1'), JSON.stringify({ [today]: 1 }))
  syncRound(laptop, server, '2026-12-08T09:00:00.000Z')
  syncRound(phone, server, '2026-12-08T09:01:00.000Z')
  // Both edit offline: the laptop at 10:00, the phone later at 10:30.
  laptop.setItem(key('cnp.water.v1'), JSON.stringify({ [today]: 4 }))
  writeSyncState(
    laptop,
    USER,
    markChanges(laptop, USER, { today, now: '2026-12-08T10:00:00.000Z' }),
  )
  phone.setItem(key('cnp.water.v1'), JSON.stringify({ [today]: 6 }))
  writeSyncState(phone, USER, markChanges(phone, USER, { today, now: '2026-12-08T10:30:00.000Z' }))
  // The older edit reaches the server first, then the newer one replaces it.
  syncRound(laptop, server, '2026-12-08T11:00:00.000Z')
  syncRound(phone, server, '2026-12-08T11:01:00.000Z')
  syncRound(laptop, server, '2026-12-08T11:02:00.000Z')
  assert.deepEqual(laptop.json('cnp.water.v1'), { [today]: 6 })
  assert.deepEqual(phone.json('cnp.water.v1'), { [today]: 6 })
})

test('a newer local edit is not overwritten by an older server copy', () => {
  const server = fakeServer()
  const laptop = memoryStorage()
  const phone = memoryStorage()
  laptop.setItem(key('cnp.notes.v1'), JSON.stringify({ [today]: 'first' }))
  syncRound(laptop, server, '2026-12-08T09:00:00.000Z')
  syncRound(phone, server, '2026-12-08T09:01:00.000Z')
  laptop.setItem(key('cnp.notes.v1'), JSON.stringify({ [today]: 'laptop at 10' }))
  syncRound(laptop, server, '2026-12-08T10:00:00.000Z')
  // The phone edited at 10:30 but syncs after: its edit is newer and stays.
  phone.setItem(key('cnp.notes.v1'), JSON.stringify({ [today]: 'phone at 10:30' }))
  writeSyncState(phone, USER, markChanges(phone, USER, { today, now: '2026-12-08T10:30:00.000Z' }))
  syncRound(phone, server, '2026-12-08T11:00:00.000Z')
  assert.deepEqual(phone.json('cnp.notes.v1'), { [today]: 'phone at 10:30' })
  syncRound(laptop, server, '2026-12-08T11:01:00.000Z')
  assert.deepEqual(laptop.json('cnp.notes.v1'), { [today]: 'phone at 10:30' })
})

test('damaged storage never deletes the server copy', () => {
  const server = fakeServer()
  const laptop = memoryStorage()
  laptop.setItem(key('cnp.foodLog.v1'), JSON.stringify([food('f1', 'Rice')]))
  syncRound(laptop, server, '2026-12-08T10:00:00.000Z')
  laptop.setItem(key('cnp.foodLog.v1'), '{not json')
  assert.deepEqual(syncRound(laptop, server, '2026-12-08T11:00:00.000Z'), [])
  assert.equal(server.records.get('food:f1').data.name, 'Rice')
})

test('entries ageing past the history cap are forgotten, not deleted', () => {
  const server = fakeServer()
  const laptop = memoryStorage()
  const old = food('old', 'Old soup', { date: '2026-09-10' })
  laptop.setItem(key('cnp.foodLog.v1'), JSON.stringify([old]))
  syncRound(laptop, server, '2026-12-08T10:00:00.000Z')
  assert.equal(server.records.size, 1)
  // A day later the entry is past the cap: it is dropped from bookkeeping quietly.
  const tomorrow = '2026-12-09'
  const state = markChanges(laptop, USER, { today: tomorrow, now: '2026-12-09T10:00:00.000Z' })
  assert.deepEqual(state.pending, {})
  assert.deepEqual(state.known, {})
  assert.equal(laptop.json('cnp.foodLog.v1').length, 1, 'the browser keeps it')
})

test('comparing only the saved area leaves other areas alone', () => {
  const laptop = memoryStorage()
  laptop.setItem(key('cnp.water.v1'), JSON.stringify({ [today]: 2 }))
  laptop.setItem(key('cnp.notes.v1'), JSON.stringify({ [today]: 'hi' }))
  const state = markChanges(laptop, USER, {
    today,
    now: '2026-12-08T10:00:00.000Z',
    bases: ['cnp.water.v1'],
  })
  assert.deepEqual(Object.keys(state.pending), [`water:${today}`])
})

test('records the server refuses are never written locally', () => {
  const phone = memoryStorage()
  const state = readSyncState(phone, USER)
  const changed = applyRecord(
    phone,
    USER,
    state,
    { kind: 'water', recordId: today, data: 9999, changedAt: '2026-12-08T10:00:00.000Z', seq: 1 },
    { today },
  )
  assert.equal(changed, '')
  assert.equal(phone.getItem(key('cnp.water.v1')), null)
})

test('an edit made while a pull is in flight is not overwritten', () => {
  const server = fakeServer()
  const laptop = memoryStorage()
  const phone = memoryStorage()
  laptop.setItem(key('cnp.notes.v1'), JSON.stringify({ [today]: 'first' }))
  syncRound(laptop, server, '2026-12-08T09:00:00.000Z')
  syncRound(phone, server, '2026-12-08T09:01:00.000Z')
  laptop.setItem(key('cnp.notes.v1'), JSON.stringify({ [today]: 'laptop' }))
  syncRound(laptop, server, '2026-12-08T10:00:00.000Z')
  // The phone starts a run, then the student edits while the pull is waiting.
  const state = markChanges(phone, USER, { today, now: '2026-12-08T11:00:00.000Z' })
  const pulled = server.pull(state.cursor)
  phone.setItem(key('cnp.notes.v1'), JSON.stringify({ [today]: 'typed during the pull' }))
  markChanges(phone, USER, { today, now: '2026-12-08T11:00:01.000Z', state })
  for (const record of pulled) applyRecord(phone, USER, state, record, { today })
  assert.deepEqual(phone.json('cnp.notes.v1'), { [today]: 'typed during the pull' })
  assert.equal(state.pending[`note:${today}`], '2026-12-08T11:00:01.000Z')
})

test('pulled records never overwrite stored text that does not read', () => {
  const phone = memoryStorage()
  phone.setItem(key('cnp.water.v1'), '{damaged')
  const state = readSyncState(phone, USER)
  const record = { kind: 'water', recordId: today, data: 2, changedAt: '2026-12-08T10:00:00.000Z' }
  assert.equal(applyRecord(phone, USER, state, record, { today }), '')
  assert.equal(phone.getItem(key('cnp.water.v1')), '{damaged')
  phone.setItem(key('cnp.foodLog.v1'), JSON.stringify({ not: 'a list' }))
  const entry = {
    kind: 'food',
    recordId: 'f1',
    data: food('f1', 'Rice'),
    changedAt: record.changedAt,
  }
  assert.equal(applyRecord(phone, USER, state, entry, { today }), '')
})

test('guest entries are added to the account without overwriting anything', () => {
  const laptop = memoryStorage()
  const now = '2026-12-08T10:00:00.000Z'
  laptop.setItem('cnp.foodLog.v1', JSON.stringify([food('g1', 'Guest toast'), food('f1', 'Clash')]))
  laptop.setItem('cnp.water.v1', JSON.stringify({ [today]: 2, '2026-12-07': 5 }))
  laptop.setItem('cnp.notes.v1', JSON.stringify({ [today]: 'guest note' }))
  laptop.setItem('cnp.profile.v1', JSON.stringify({ age: 30 }))
  laptop.setItem(key('cnp.foodLog.v1'), JSON.stringify([food('f1', 'Account rice')]))
  laptop.setItem(key('cnp.water.v1'), JSON.stringify({ [today]: 4 }))
  laptop.setItem(key('cnp.notes.v1'), JSON.stringify({ [today]: 'account note' }))
  laptop.setItem(key('cnp.profile.v1'), JSON.stringify({ age: 19 }))
  assert.equal(guestEntryCount(laptop, today), 6)
  assert.equal(shouldAskAboutGuest(laptop, USER, { today, now }), true)

  addGuestEntries(laptop, USER, { today, now })
  const names = laptop.json('cnp.foodLog.v1').map((entry) => entry.name)
  assert.deepEqual(names, ['Account rice', 'Guest toast', 'Clash'])
  const ids = laptop.json('cnp.foodLog.v1').map((entry) => entry.id)
  assert.equal(new Set(ids).size, 3, 'a clashing id gets a new one')
  assert.deepEqual(laptop.json('cnp.water.v1'), { [today]: 4, '2026-12-07': 5 })
  assert.equal(laptop.json('cnp.notes.v1')[today], 'account note\n\nguest note')
  assert.equal(laptop.json('cnp.profile.v1').age, 19, 'the account profile is kept')
  assert.equal(shouldAskAboutGuest(laptop, USER, { today, now }), false)

  // Guest keys stay until everything has synced, then go.
  const server = fakeServer()
  assert.deepEqual(finishGuestImport(laptop, USER), [])
  syncRound(laptop, server, now)
  assert.ok(finishGuestImport(laptop, USER).includes('cnp.foodLog.v1'))
  assert.equal(laptop.getItem('cnp.foodLog.v1'), null)
  assert.equal(laptop.json('cnp.foodLog.v1').length, 3)
})

test('guest keys that could not be merged are never removed', () => {
  const laptop = memoryStorage()
  laptop.setItem('cnp.water.v1', JSON.stringify({ [today]: 2 }))
  laptop.setItem(key('cnp.water.v1'), '{damaged')
  const now = '2026-12-08T10:00:00.000Z'
  addGuestEntries(laptop, USER, { today, now })
  const state = readSyncState(laptop, USER)
  state.pending = {}
  writeSyncState(laptop, USER, state)
  finishGuestImport(laptop, USER)
  assert.equal(laptop.getItem('cnp.water.v1'), JSON.stringify({ [today]: 2 }))
})

test('"Not now" waits a week; "Don\'t ask again" stops asking', () => {
  const laptop = memoryStorage()
  laptop.setItem('cnp.water.v1', JSON.stringify({ [today]: 2 }))
  const now = '2026-12-08T10:00:00.000Z'
  answerGuest(laptop, USER, 'later', { now })
  assert.equal(shouldAskAboutGuest(laptop, USER, { today, now: '2026-12-14T10:00:00.000Z' }), false)
  assert.equal(shouldAskAboutGuest(laptop, USER, { today, now: '2026-12-16T10:00:00.000Z' }), true)
  answerGuest(laptop, USER, 'never', { now })
  assert.equal(shouldAskAboutGuest(laptop, USER, { today, now: '2027-06-01T00:00:00.000Z' }), false)
})
