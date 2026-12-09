import assert from 'node:assert/strict'
import test from 'node:test'
import { SYNC_RECORD_MAX_CHARS, checkSyncRecord, oldestSyncedDay } from './syncRecords.js'

const today = '2026-12-08'
const check = (kind, id, data) => checkSyncRecord(kind, id, data, { today })
const food = (extra = {}) => ({
  id: 'f1',
  name: 'Oatmeal',
  date: today,
  meal: 'breakfast',
  source: 'manual',
  servings: 1,
  serving: '1 cup',
  ingredients: '',
  nutrients: { calories: 182.4, protein: 6 },
  ...extra,
})

test('the history cap keeps the last 90 days', () => {
  assert.equal(oldestSyncedDay(today), '2026-09-10')
  assert.equal(oldestSyncedDay('2026-03-01', 1), '2026-03-01')
})

test('valid records come back normalized, with their day', () => {
  const entry = check('food', 'f1', food({ name: '  Oatmeal  ' }))
  assert.equal(entry.data.name, 'Oatmeal')
  assert.equal(entry.day, today)
  assert.deepEqual(check('water', today, 3), { data: 3, day: today })
  assert.deepEqual(check('note', today, 'Felt good'), { data: 'Felt good', day: today })
  assert.deepEqual(check('weight', today, 70.5), { data: 70.5, day: today })
  assert.deepEqual(check('weightUnit', 'unit', 'lb'), { data: 'lb', day: '' })
  const profile = check('profile', 'profile', { age: 19, sex: 'female', unknownField: 'x' })
  assert.equal(profile.data.age, 19)
  assert.equal(profile.data.unknownField, undefined, 'unknown fields are dropped')
  const event = {
    id: 'e1',
    title: 'Chemistry',
    type: 'class',
    days: [1, 3],
    startTime: '09:00',
    endTime: '10:15',
    location: '',
  }
  assert.deepEqual(check('scheduleEvent', 'e1', event), { data: event, day: '' })
  const run = {
    id: 'x1',
    date: today,
    name: 'Running',
    minutes: 30,
    calories: 343,
    estimated: true,
  }
  assert.deepEqual(check('exercise', 'x1', run), { data: run, day: today })
})

test('bad records are refused with a reason', () => {
  assert.deepEqual(check('plan', 'p', {}), { error: 'kind' })
  assert.deepEqual(check('__proto__', 'p', {}), { error: 'kind' })
  assert.deepEqual(check('food', 'bad id!', food()), { error: 'id' })
  assert.deepEqual(check('food', 'other', food()), { error: 'invalid' }, 'id must match the entry')
  assert.deepEqual(check('profile', 'someone-else', {}), { error: 'id' })
  assert.deepEqual(check('water', '2026-02-30', 3), { error: 'id' })
  assert.deepEqual(check('water', today, 999), { error: 'invalid' })
  assert.deepEqual(check('note', today, ''), { error: 'invalid' })
  assert.deepEqual(check('food', 'f1', food({ meal: 'brunch' })), { error: 'invalid' })
  assert.deepEqual(check('food', 'f1', food({ date: '2026-09-09' })), { error: 'too-old' })
  assert.deepEqual(check('water', '2026-09-09', 2), { error: 'too-old' })
  assert.deepEqual(check('weightUnit', 'unit', 'stone'), { error: 'invalid' })
  const huge = food({ ingredients: 'x'.repeat(SYNC_RECORD_MAX_CHARS) })
  assert.deepEqual(check('food', 'f1', huge), { error: 'too-large' })
})

test('a deleted record needs only a valid kind and id', () => {
  assert.deepEqual(check('food', 'f1', null), { data: null, day: '' })
  assert.deepEqual(check('water', today, null), { data: null, day: today })
  assert.deepEqual(check('water', 'nope', null), { error: 'id' })
})
