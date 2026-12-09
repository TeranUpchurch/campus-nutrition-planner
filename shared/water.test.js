import assert from 'node:assert/strict'
import test from 'node:test'
import { WATER_MAX_CUPS, changeCups, cupsOn, readWater } from './water.js'

const today = '2026-12-07'

test('cups go up and down by day, never below 0 or above the ceiling', () => {
  let days = {}
  days = changeCups(days, today, 1, today)
  days = changeCups(days, today, 1, today)
  assert.deepEqual(days, { [today]: 2 })
  assert.equal(cupsOn(days, '2026-12-06'), 0)
  days = changeCups(days, '2026-12-06', 1, today)
  assert.deepEqual(days, { [today]: 2, '2026-12-06': 1 })
  // Back to 0 removes the day.
  assert.deepEqual(changeCups(days, '2026-12-06', -1, today), { [today]: 2 })
  assert.equal(changeCups({}, today, -1, today), null)
  assert.equal(changeCups({ [today]: WATER_MAX_CUPS }, today, 1, today), null)
})

test('future, invalid days and odd amounts are refused', () => {
  assert.equal(changeCups({}, '2026-12-08', 1, today), null)
  assert.equal(changeCups({}, '2026-02-30', 1, today), null)
  assert.equal(changeCups({}, today, 0.5, today), null)
})

test('stored water that cannot be read is dropped with a warning', () => {
  assert.deepEqual(readWater(''), { days: {}, storageWarning: '' })
  assert.deepEqual(readWater('{"2026-12-07":3}'), { days: { '2026-12-07': 3 }, storageWarning: '' })
  const mixed = readWater(
    '{"2026-12-07":3,"bad":2,"2026-12-06":-1,"2026-12-05":1.5,"2026-12-04":99}',
  )
  assert.deepEqual(mixed.days, { '2026-12-07': 3 })
  assert.ok(mixed.storageWarning)
  for (const raw of ['[1]', 'null', '{', '"x"']) assert.deepEqual(readWater(raw).days, {}, raw)
})
