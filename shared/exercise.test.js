import assert from 'node:assert/strict'
import test from 'node:test'
import { estimateCalories, exerciseTotals, readExercise, validateExercise } from './exercise.js'

const today = '2026-12-08'
const item = (extra = {}) => ({
  id: 'a1',
  date: today,
  name: 'Running',
  minutes: 30,
  calories: 343,
  estimated: true,
  ...extra,
})

test('calories burned are estimated from the activity, minutes and weight', () => {
  // 9.8 MET x 70 kg x 0.5 h
  assert.equal(estimateCalories('running', 30, 70), 343)
  assert.equal(estimateCalories('walking', 60, 60), 210)
  assert.equal(estimateCalories('running', 30, null), null)
  assert.equal(estimateCalories('juggling', 30, 70), null)
})

test('an activity needs a name, whole minutes, a past day and sensible calories', () => {
  assert.deepEqual(validateExercise(item(), today), {})
  assert.deepEqual(validateExercise(item({ calories: null }), today), {})
  const errors = validateExercise(
    item({ date: '2026-12-09', name: ' ', minutes: 0.5, calories: 9000 }),
    today,
  )
  assert.deepEqual(Object.keys(errors).sort(), ['calories', 'date', 'minutes', 'name'])
  assert.ok(validateExercise(item({ minutes: 601 }), today).minutes)
  assert.ok(validateExercise(item({ name: 'x'.repeat(61) }), today).name)
})

test('a day sums minutes and the calories that are known', () => {
  const items = [
    item(),
    item({ id: 'a2', minutes: 20, calories: null, estimated: false }),
    item({ id: 'a3', date: '2026-12-07', minutes: 45 }),
  ]
  assert.deepEqual(exerciseTotals(items, today), {
    count: 2,
    minutes: 50,
    calories: 343,
    estimated: true,
  })
  assert.deepEqual(
    exerciseTotals([item({ calories: null, estimated: false })], today).calories,
    null,
  )
  assert.equal(exerciseTotals(items, '2026-12-01').count, 0)
})

test('stored activities that cannot be read are dropped with a warning', () => {
  assert.deepEqual(readExercise(''), { items: [], storageWarning: '' })
  const good = item()
  assert.deepEqual(readExercise(JSON.stringify([good])), { items: [good], storageWarning: '' })
  const mixed = readExercise(
    JSON.stringify([
      good,
      good,
      { ...good, id: 'b', minutes: -1 },
      null,
      { ...good, id: 'c', estimated: 'yes' },
    ]),
  )
  assert.deepEqual(mixed.items, [good])
  assert.ok(mixed.storageWarning)
  for (const raw of ['{}', 'null', '{']) assert.deepEqual(readExercise(raw).items, [], raw)
})
