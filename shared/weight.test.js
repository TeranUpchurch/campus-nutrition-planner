import assert from 'node:assert/strict'
import test from 'node:test'
import {
  displayWeight,
  latestWeight,
  parseWeight,
  readWeight,
  weightTrend,
  withWeight,
  withoutWeight,
} from './weight.js'

const today = '2026-12-08'

test('weights are typed in kg or lb and kept in kg', () => {
  assert.deepEqual(parseWeight('70.4', 'kg'), { kg: 70.4 })
  assert.deepEqual(parseWeight('70,4', 'kg'), { kg: 70.4 })
  assert.deepEqual(parseWeight('155', 'lb'), { kg: 70.31 })
  assert.equal(displayWeight(70.31, 'lb'), '155.0')
  assert.equal(displayWeight(70, 'kg'), '70.0')
  for (const [text, unit] of [
    ['', 'kg'],
    ['abc', 'kg'],
    ['29', 'kg'],
    ['301', 'kg'],
    ['60', 'lb'],
  ])
    assert.ok(parseWeight(text, unit).error, `${text} ${unit}`)
  assert.match(parseWeight('20', 'lb').error, /from 67 to 661 lb/)
})

test('pounds are accepted exactly from 67 to 661 lb, as the message says', () => {
  for (const text of ['66.2', '66.9', '661.1', '661.3'])
    assert.match(parseWeight(text, 'lb').error ?? '', /from 67 to 661 lb/, text)
  for (const text of ['67', '661']) assert.ok(parseWeight(text, 'lb').kg, text)
  // Kilograms keep their own whole-number ends.
  for (const text of ['30', '300']) assert.ok(parseWeight(text, 'kg').kg, text)
})

test('one weight per day, today or earlier', () => {
  let days = withWeight({}, today, 70.4, today)
  days = withWeight(days, '2026-12-01', 71, today)
  assert.deepEqual(days, { '2026-12-08': 70.4, '2026-12-01': 71 })
  assert.deepEqual(withWeight(days, today, 70.2, today)[today], 70.2)
  assert.equal(withWeight(days, '2026-12-09', 70, today), null)
  assert.equal(withWeight(days, '2026-02-30', 70, today), null)
  assert.equal(withWeight(days, today, 10, today), null)
  assert.deepEqual(latestWeight(days), { date: today, kg: 70.4 })
  assert.deepEqual(withoutWeight(days, today), { '2026-12-01': 71 })
  assert.equal(latestWeight({}), null)
})

test('the trend smooths day-to-day changes and carries over days without a weight', () => {
  const days = { '2026-12-01': 70, '2026-12-03': 71, '2026-12-04': 70 }
  const dates = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']
  assert.deepEqual(
    weightTrend(days, dates).map((point) => point.trend),
    [null, 70, 70, 70.1, 70.09],
  )
  assert.deepEqual(weightTrend({}, dates.slice(0, 1)), [{ date: '2026-11-30', trend: null }])
})

test('stored weights that cannot be read are dropped with a warning', () => {
  assert.deepEqual(readWeight(''), { unit: 'kg', days: {}, storageWarning: '' })
  assert.deepEqual(readWeight('{"unit":"lb","days":{"2026-12-08":70}}'), {
    unit: 'lb',
    days: { '2026-12-08': 70 },
    storageWarning: '',
  })
  const mixed = readWeight(
    JSON.stringify({
      unit: 'stone',
      days: { '2026-12-08': 70, bad: 70, '2026-12-07': 5, '2026-12-06': '70' },
    }),
  )
  assert.deepEqual(mixed.days, { '2026-12-08': 70 })
  assert.equal(mixed.unit, 'kg')
  assert.ok(mixed.storageWarning)
  for (const raw of ['[]', 'null', '{', '{"days":[]}'])
    assert.deepEqual(readWeight(raw).days, {}, raw)
})
