import assert from 'node:assert/strict'
import test from 'node:test'
import {
  activitySummary,
  averageDays,
  dailySummaries,
  niceMaximum,
  trendDates,
  trendRange,
  waterSummary,
} from './trends.js'

const food = (date, nutrients, servings = 1) => ({
  id: `${date}-${Object.values(nutrients).join('-')}`,
  name: 'Food',
  date,
  meal: 'lunch',
  source: 'manual',
  servings,
  serving: '1 cup',
  ingredients: '',
  nutrients,
})

test('the range is 7 or 30 days ending today', () => {
  assert.equal(trendRange('30'), 30)
  for (const value of [null, '', '14', 'x', '7']) assert.equal(trendRange(value), 7)
  assert.deepEqual(trendDates('2026-12-07', 7), [
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
    '2026-12-06',
    '2026-12-07',
  ])
  const month = trendDates('2026-03-01', 30)
  assert.equal(month.length, 30)
  assert.equal(month[0], '2026-01-31')
})

test('averages count only days with food, and each nutrient only where it is known', () => {
  const dates = trendDates('2026-12-07', 7)
  const entries = [
    food('2026-12-05', { calories: 1800, protein: 60 }),
    food('2026-12-06', { calories: 1000 }),
    food('2026-12-06', { calories: 500 }, 2), // 1,000 kcal from two servings
    food('2026-12-07', { calories: 2400, protein: 90 }),
    food('2026-11-01', { calories: 9999 }), // outside the range
  ]
  const days = dailySummaries(entries, dates)
  assert.equal(days.length, 7)
  assert.equal(days[5].totals.calories, 2000)
  assert.equal(days[0].count, 0)
  const { loggedDays, averages, knownDays } = averageDays(days)
  assert.equal(loggedDays, 3)
  // (1,800 + 2,000 + 2,400) / 3 days, by hand.
  assert.equal(averages.calories, 2066.67)
  // Protein was listed on two of the three days: (60 + 90) / 2.
  assert.equal(averages.protein, 75)
  assert.deepEqual(knownDays, { calories: 3, protein: 2 })
})

test('no food logged means no averages, not zeros', () => {
  const days = dailySummaries([], trendDates('2026-12-07', 7))
  assert.deepEqual(averageDays(days), { loggedDays: 0, averages: {}, knownDays: {} })
})

test('the chart axis ends at a round number above the tallest bar', () => {
  assert.equal(niceMaximum(2640), 3000)
  assert.equal(niceMaximum(2200), 2500)
  assert.equal(niceMaximum(1900), 2000)
  assert.equal(niceMaximum(0), 100)
})

test('water averages only days with water; activity sums the range', () => {
  const dates = ['2026-12-06', '2026-12-07', '2026-12-08']
  assert.deepEqual(waterSummary({ '2026-12-06': 3, '2026-12-08': 4, '2026-12-01': 8 }, dates), {
    days: 2,
    averageCups: 3.5,
  })
  assert.deepEqual(waterSummary({}, dates), { days: 0, averageCups: 0 })
  const item = (date, minutes, calories, estimated = false) => ({
    id: date + minutes,
    date,
    name: 'Walk',
    minutes,
    calories,
    estimated,
  })
  assert.deepEqual(
    activitySummary(
      [
        item('2026-12-06', 30, 120, true),
        item('2026-12-06', 15, null),
        item('2026-12-08', 20, 80),
        item('2026-11-01', 60, 300),
      ],
      dates,
    ),
    { days: 2, minutes: 65, calories: 200, estimated: true },
  )
  assert.deepEqual(activitySummary([], dates), {
    days: 0,
    minutes: 0,
    calories: null,
    estimated: false,
  })
})
