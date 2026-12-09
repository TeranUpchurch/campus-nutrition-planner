import assert from 'node:assert/strict'
import test from 'node:test'
import {
  SAVED_NAME_LIMIT,
  foodItem,
  mealItem,
  readSavedFoods,
  savedFood,
  savedItemCalories,
  savedItemDrafts,
  starredItem,
  suggestedMealName,
  validateSavedItem,
} from './savedFoods.js'
import { validateFoodEntry } from './foodLog.js'

const entry = (id, name, calories, extra = {}) => ({
  id,
  name,
  date: '2026-12-06',
  meal: 'breakfast',
  source: 'manual',
  servings: 2,
  serving: '1 cup',
  ingredients: '',
  nutrients: { calories, protein: 5 },
  ...extra,
})

test('a saved food keeps the food and servings but not the day, meal or id', () => {
  assert.deepEqual(savedFood(entry('e1', ' Oatmeal ', 150)), {
    name: 'Oatmeal',
    serving: '1 cup',
    ingredients: '',
    servings: 2,
    source: 'manual',
    nutrients: { calories: 150, protein: 5 },
    dining: null,
  })
})

test('a saved meal logs again as new, valid entries on any day and meal', () => {
  const meal = mealItem('m1', 'My breakfast', [entry('a', 'Oatmeal', 150), entry('b', 'Tea', 0)])
  assert.deepEqual(validateSavedItem(meal), {})
  const drafts = savedItemDrafts(meal, '2026-12-07', 'lunch')
  assert.equal(drafts.length, 2)
  for (const draft of drafts) {
    assert.equal(draft.id, '')
    assert.equal(draft.date, '2026-12-07')
    assert.equal(draft.meal, 'lunch')
    assert.deepEqual(validateFoodEntry(draft, '2026-12-07'), {})
  }
  // 150 kcal x 2 servings + 0.
  assert.equal(savedItemCalories(meal), 300)
  assert.equal(savedItemCalories(mealItem('m2', 'x', [entry('c', 'Mystery', undefined)])), null)
})

test('a starred food is found again whatever day, meal or servings it was logged with', () => {
  const items = [foodItem('f1', entry('a', 'Oatmeal', 150))]
  assert.equal(
    starredItem(items, { ...entry('z', 'Oatmeal', 150), date: '2026-01-01', servings: 1 })?.id,
    'f1',
  )
  assert.equal(starredItem(items, entry('z', 'Oatmeal', 151)), undefined)
})

test('names are required, trimmed and limited; foods must be loggable', () => {
  assert.ok(validateSavedItem(mealItem('m', '   ', [entry('a', 'Oatmeal', 1)])).name)
  assert.ok(
    validateSavedItem(mealItem('m', 'x'.repeat(SAVED_NAME_LIMIT + 1), [entry('a', 'O', 1)])).name,
  )
  assert.ok(validateSavedItem(mealItem('m', 'Empty', [])).foods)
  assert.ok(
    validateSavedItem({ ...mealItem('m', 'Bad', [entry('a', 'O', 1)]), foods: [{ name: 'x' }] })
      .foods,
  )
  assert.ok(
    validateSavedItem({
      ...foodItem('f', entry('a', 'O', 1)),
      foods: [savedFood(entry('a', 'O', 1)), savedFood(entry('b', 'P', 1))],
    }).foods,
  )
  assert.equal(
    suggestedMealName([entry('a', 'Oatmeal', 1), entry('b', 'Tea', 1), entry('c', 'Oatmeal', 1)]),
    'Oatmeal + Tea',
  )
  assert.equal(suggestedMealName([entry('a', 'x'.repeat(80), 1)]).length, SAVED_NAME_LIMIT)
})

test('stored items that cannot be read are dropped with a warning, never a crash', () => {
  const good = mealItem('m1', 'Good', [entry('a', 'Oatmeal', 150)])
  assert.deepEqual(readSavedFoods(''), { items: [], storageWarning: '' })
  assert.deepEqual(readSavedFoods(JSON.stringify([good])), { items: [good], storageWarning: '' })
  const mixed = readSavedFoods(JSON.stringify([good, good, { id: 'x' }, null]))
  assert.deepEqual(mixed.items, [good])
  assert.ok(mixed.storageWarning)
  for (const raw of ['{', '{"a":1}', 'null']) assert.deepEqual(readSavedFoods(raw).items, [], raw)
})
