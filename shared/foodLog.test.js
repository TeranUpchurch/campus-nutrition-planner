import assert from 'node:assert/strict'
import test from 'node:test'
import {
  MEALS,
  servingText,
  copyFoodEntries,
  mealForMinute,
  quickAddEntry,
  validateFoodEntry,
  formatTotal,
  foodPageUrl,
} from './foodLog.js'

const at = (hours, minutes = 0) => hours * 60 + minutes

test('mealForMinute preselects the meal for the time of day', () => {
  assert.equal(mealForMinute(at(7, 30)), 'breakfast')
  assert.equal(mealForMinute(at(10, 59)), 'breakfast')
  assert.equal(mealForMinute(at(11)), 'lunch')
  assert.equal(mealForMinute(at(15, 59)), 'lunch')
  assert.equal(mealForMinute(at(16)), 'dinner')
  assert.equal(mealForMinute(at(20, 59)), 'dinner')
  assert.equal(mealForMinute(at(21)), 'snacks')
  assert.equal(mealForMinute(at(2)), 'snacks')
  assert.equal(mealForMinute(at(4)), 'breakfast')
})

test('mealForMinute always returns a real meal id, or none for bad input', () => {
  for (let minute = 0; minute < 24 * 60; minute += 1)
    assert.ok(MEALS.some((meal) => meal.id === mealForMinute(minute)))
  assert.equal(mealForMinute(Number.NaN), '')
  assert.equal(mealForMinute(undefined), '')
})

test('copying a day or a meal makes new entries with the same food and servings', () => {
  const food = (id, date, meal, servings) => ({
    id,
    name: `Food ${id}`,
    date,
    meal,
    source: 'manual',
    servings,
    serving: '1 cup',
    ingredients: '',
    nutrients: { calories: 100, protein: 4 },
  })
  const log = [
    food('a', '2026-12-06', 'breakfast', 1.5),
    food('b', '2026-12-06', 'lunch', 2),
    food('c', '2026-12-05', 'breakfast', 1),
  ]
  const day = copyFoodEntries(log, '2026-12-06', '2026-12-07')
  assert.deepEqual(
    day.map((entry) => [entry.name, entry.meal, entry.date, entry.servings, entry.id]),
    [
      ['Food a', 'breakfast', '2026-12-07', 1.5, ''],
      ['Food b', 'lunch', '2026-12-07', 2, ''],
    ],
  )
  assert.deepEqual(day[0].nutrients, { calories: 100, protein: 4 })
  for (const entry of day) assert.deepEqual(validateFoodEntry(entry, '2026-12-07'), {})
  // One meal only; the originals are untouched.
  assert.deepEqual(
    copyFoodEntries(log, '2026-12-06', '2026-12-07', 'lunch').map((entry) => entry.name),
    ['Food b'],
  )
  assert.equal(log[0].date, '2026-12-06')
  assert.deepEqual(copyFoodEntries(log, '2026-12-01', '2026-12-07'), [])
})

test('a quick add is a one-serving manual entry; calories are required and capped', () => {
  const where = {
    date: '2026-12-07',
    meal: 'lunch',
    today: '2026-12-07',
    name: 'Quick add',
    serving: '1 quick add',
  }
  const { entry, errors } = quickAddEntry({ calories: ' 350 ', protein: '20', carbs: '' }, where)
  assert.deepEqual(errors, {})
  assert.deepEqual(entry, {
    name: 'Quick add',
    serving: '1 quick add',
    ingredients: '',
    date: '2026-12-07',
    meal: 'lunch',
    servings: 1,
    source: 'manual',
    nutrients: { calories: '350', protein: '20' },
  })
  for (const calories of ['', '0', '-5', 'abc', '10001'])
    assert.ok(quickAddEntry({ calories }, where).errors.calories, calories)
  assert.deepEqual(quickAddEntry({ calories: '10000' }, where).errors, {})
  assert.ok(quickAddEntry({ calories: '100', fat: 'x' }, where).errors.fat)
  assert.ok(quickAddEntry({ calories: '100' }, { ...where, date: '2026-12-08' }).errors.date)
  assert.ok(quickAddEntry({ calories: '100' }, { ...where, meal: '' }).errors.meal)
})

test('calories show as whole numbers', async () => {
  const { formatCalories } = await import('./foodLog.js')
  assert.equal(formatCalories(316.54), '317')
  assert.equal(formatCalories(122.22), '122')
  assert.equal(formatCalories(1536.8), '1,537')
  assert.equal(formatCalories(undefined), '0')
})

test('totals show whole calories and only meaningful decimals (U30)', () => {
  assert.equal(formatTotal(647.16, 'kcal'), '647')
  assert.equal(formatTotal(2124.6, 'kcal'), '2,125')
  assert.equal(formatTotal(110.13, 'g'), '110.1')
  assert.equal(formatTotal(20, 'g'), '20')
  assert.equal(formatTotal(0.9324, 'g'), '0.93')
  assert.equal(formatTotal(1.5, 'mg'), '1.5')
})

test('the readable page for a dining food: its own page, none, or the details page', () => {
  const details = 'https://menu.example.edu/label?id=1'
  assert.equal(foodPageUrl({ detailUrl: details }), details)
  assert.equal(foodPageUrl({ detailUrl: 'https://api.example.edu/item/1', pageUrl: null }), null)
  assert.equal(
    foodPageUrl({
      detailUrl: 'https://api.example.edu/item/1',
      pageUrl: 'https://menu.example.edu/1',
    }),
    'https://menu.example.edu/1',
  )
  assert.equal(foodPageUrl({}), null)
})

test('servingText reads naturally for one serving and for several', () => {
  assert.equal(servingText(1, '1 medium'), '1 medium')
  assert.equal(servingText(2, '1 cup'), '2 × 1 cup')
  assert.equal(servingText(1.5, '1 bowl'), '1.5 × 1 bowl')
  assert.equal(servingText(1, '1'), '1 serving')
  assert.equal(servingText(3, ''), '3 servings')
})
