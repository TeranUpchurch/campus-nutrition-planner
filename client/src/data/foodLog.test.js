import assert from 'node:assert/strict'
import test from 'node:test'
import {
  diningNutrients,
  entriesForDate,
  exactNumber,
  foodFromCommon,
  foodFromDining,
  foodLogLink,
  formatPublished,
  mealForPeriod,
  quickDiningEntry,
  normalizeFoodEntry,
  readFoodLog,
  recentFoods,
  repeatFoodEntry,
  summarizeFoodLog,
  validLogDate,
  validateFoodEntry,
} from '../../../shared/foodLog.js'

const manual = {
  id: 'oatmeal',
  source: 'manual',
  date: '2026-10-11',
  meal: 'breakfast',
  name: ' Oatmeal ',
  serving: ' 1 bowl ',
  ingredients: '',
  servings: '1.5',
  nutrients: { calories: '200', protein: '10', carbs: '30', fat: '5', sodium: '', calcium: '0' },
}

test('a USDA food keeps its source and portion-scaled nutrition after reloading', () => {
  const food = foodFromCommon(
    { id: 2708614, name: 'Cheese pizza', nutrients: { calories: 266, calcium: 188, vitaminD: 0 } },
    { label: '1 slice', grams: 119 },
  )
  const draft = { ...food, id: 'pizza', date: manual.date, meal: 'lunch', servings: '2' }
  assert.deepEqual(validateFoodEntry(draft), {})
  assert.ok(validateFoodEntry({ ...draft, common: null }).common)
  const { entries, storageWarning } = readFoodLog(JSON.stringify([normalizeFoodEntry(draft)]))
  assert.equal(storageWarning, '')
  assert.equal(entries[0].source, 'common')
  assert.equal(entries[0].common.fdcId, 2708614)
  assert.equal(entries[0].serving, '1 slice (119 g)')
  assert.deepEqual(summarizeFoodLog(entries).totals, {
    calories: 633.08,
    calcium: 447.44,
    vitaminD: 0,
  })
})
const item = {
  id: 'cookie',
  name: 'Cookie',
  ingredients: 'Flour, chocolate',
  labels: ['Vegetarian'],
  nutrition: [
    { id: 'calories', label: 'Calories', value: '640', unit: '' },
    { id: 'servingSize', label: 'Serving Size', value: '4.6', unit: 'oz' },
    { id: 'proteinContent', label: 'Protein', value: '4', unit: 'g' },
    { id: 'fatContent', label: 'Fat', value: '37', unit: 'g' },
    { id: 'carbohydrateContent', label: 'Carbs', value: '74', unit: 'g' },
    { id: 'sodiumContent', label: 'Sodium', value: '650', unit: 'mg' },
    { id: 'vitaminB12', label: 'Vitamin B12', value: '0.002', unit: 'mg' },
    { id: 'ironContent', label: 'Iron', value: '< 5', unit: 'mg' },
    { id: 'calciumContent', label: 'Calcium', value: '20', unit: '%' },
  ],
}
const menu = {
  date: '2026-10-11',
  school: { id: 'pacific', name: 'University of the Pacific' },
  cafe: {
    name: 'The Marketplace',
    sourceUrl: 'https://pacific.cafebonappetit.com/cafe/the-marketplace/',
  },
}
const meal = { id: 'brunch', name: 'Brunch' }
const station = { id: 'dessert', name: 'Dessert' }

test('recent foods use log dates and latest portions, without combining different recipes or sources', () => {
  const original = normalizeFoodEntry(manual)
  const latest = { ...original, id: 'latest', servings: 2 }
  const backdated = { ...original, id: 'backdated', date: '2026-10-10', servings: 3 }
  const differentRecipe = { ...original, id: 'recipe', nutrients: { calories: 300 } }
  const differentPortion = { ...original, id: 'portion', serving: '100 g' }
  const dining = { ...original, ...foodFromDining(item, menu, meal, station), id: 'dining' }
  const newerMenu = {
    ...dining,
    id: 'new-menu',
    dining: { ...dining.dining, menuDate: '2026-10-12' },
  }
  const entries = [
    original,
    dining,
    differentRecipe,
    differentPortion,
    latest,
    newerMenu,
    backdated,
  ]
  const before = structuredClone(entries)
  assert.deepEqual(
    recentFoods(entries).map((entry) => entry.id),
    ['new-menu', 'latest', 'portion', 'recipe'],
  )
  assert.equal(recentFoods(entries)[1].servings, 2)
  assert.equal(recentFoods(entries, 2).length, 2)
  assert.deepEqual(recentFoods([]), [])
  assert.deepEqual(entries, before)
})

test('log again creates a fresh draft for the destination while retaining source snapshots and unknown nutrition', () => {
  const sources = [
    normalizeFoodEntry(manual),
    normalizeFoodEntry({ ...manual, ...foodFromDining(item, menu, meal, station) }),
    normalizeFoodEntry({
      ...manual,
      ...foodFromCommon(
        { id: 42, name: 'Oats', nutrients: { calories: 200 } },
        { label: '1 cup', grams: 100 },
      ),
    }),
  ]
  for (const original of sources) {
    const before = structuredClone(original)
    const draft = repeatFoodEntry(original, '2026-10-12', 'snacks')
    assert.equal(draft.id, '')
    assert.equal(draft.date, '2026-10-12')
    assert.equal(draft.meal, 'snacks')
    assert.deepEqual(validateFoodEntry(draft, '2026-10-12'), {})
    assert.equal(draft.servings, original.servings)
    assert.deepEqual(draft.nutrients, original.nutrients)
    assert.deepEqual(draft.dining, original.dining)
    assert.deepEqual(draft.common, original.common)
    draft.servings = 0.5
    draft.nutrients.calories = 123
    assert.deepEqual(original, before)
  }
})

test('manual nutrition preserves zero while omitting blanks and validates meal/date/servings', () => {
  assert.deepEqual(validateFoodEntry(manual, '2026-10-11'), {})
  const entry = normalizeFoodEntry(manual)
  assert.equal(entry.name, 'Oatmeal')
  assert.equal(entry.servings, 1.5)
  assert.equal(entry.nutrients.calcium, 0)
  assert.ok(!Object.hasOwn(entry.nutrients, 'sodium'))
  for (const servings of ['', '0', '-1', 'Infinity', '1e3', '1001'])
    assert.ok(validateFoodEntry({ ...manual, servings }).servings)
  assert.ok(validateFoodEntry({ ...manual, meal: 'brunch' }).meal)
  assert.ok(validateFoodEntry({ ...manual, date: '2026-10-12' }, '2026-10-11').date)
  assert.ok(validateFoodEntry({ ...manual, nutrients: { calories: '-1' } }).calories)
  assert.ok(validateFoodEntry({ ...manual, nutrients: { constructor: 1 } }).constructor)
})

test('rejects invalid calendar days and accepts a leap day', () => {
  for (const date of ['2026-02-29', '2026-04-31', '2026-13-01', '10/11/2026', null])
    assert.equal(validLogDate(date), false)
  assert.equal(validLogDate('2024-02-29'), true)
})

test('exact numbers reject qualified, approximate, percent, and nonfinite amounts', () => {
  for (const value of ['', ' ', '< 5', '~10', '20%', '1,000', false, Infinity, -1])
    assert.equal(exactNumber(value), null)
  assert.equal(exactNumber('0'), 0)
  assert.equal(exactNumber(' .5 '), 0.5)
})

test('published fields map to registry units without inventing qualified or percent values', () => {
  assert.deepEqual(diningNutrients(item), {
    calories: 640,
    protein: 4,
    fat: 37,
    carbs: 74,
    sodium: 650,
    vitaminB12: 2,
  })
  assert.deepEqual(diningNutrients({ nutrition: [] }), {})
})

test('dining entries snapshot source details and remain usable without the live menu', () => {
  const food = foodFromDining(item, menu, meal, station)
  assert.equal(food.serving, '4.6 oz')
  assert.equal(food.dining.menuDate, '2026-10-11')
  assert.notEqual(food.dining.publishedNutrition, item.nutrition)
  assert.deepEqual(
    validateFoodEntry({ ...food, date: '2026-10-11', meal: 'snacks', servings: '.5' }),
    {},
  )
  assert.ok(
    validateFoodEntry({ ...food, dining: null, date: '2026-10-11', meal: 'snacks', servings: '1' })
      .dining,
  )
  assert.equal(
    foodFromDining({ ...item, nutrition: [] }, menu, meal, station).serving,
    '1 serving (size not published)',
  )
})

test('daily totals scale portions and filter history without adding demo values', () => {
  const first = normalizeFoodEntry(manual)
  const second = normalizeFoodEntry({
    ...manual,
    id: 'second',
    servings: '0.5',
    nutrients: { calories: '640', protein: '4', fat: '37', carbs: '74' },
  })
  const history = { ...first, id: 'yesterday', date: '2026-10-10' }
  const entries = entriesForDate([first, second, history], '2026-10-11')
  assert.deepEqual(summarizeFoodLog(entries).totals, {
    calories: 620,
    protein: 17,
    carbs: 82,
    fat: 26,
    calcium: 0,
  })
  assert.equal(summarizeFoodLog(entries).knownCounts.calcium, 1)
  assert.deepEqual(summarizeFoodLog([]), { totals: {}, knownCounts: {}, count: 0 })
})

test('missing nutrition stays unknown even when mixed with known zero amounts', () => {
  const unknown = normalizeFoodEntry({ ...manual, nutrients: {}, servings: '1' })
  const zero = normalizeFoodEntry({
    ...manual,
    id: 'water',
    nutrients: { calories: '0' },
    servings: '1',
  })
  assert.deepEqual(summarizeFoodLog([unknown]).totals, {})
  assert.deepEqual(summarizeFoodLog([unknown, zero]), {
    totals: { calories: 0 },
    knownCounts: { calories: 1 },
    count: 2,
  })
})

test('saved logs recover valid entries and warn about corrupt or duplicate entries', () => {
  const entry = normalizeFoodEntry(manual)
  const result = readFoodLog(
    JSON.stringify([entry, entry, null, { ...entry, id: 'bad', nutrients: { protein: -1 } }]),
  )
  assert.deepEqual(result.entries, [entry])
  assert.ok(result.storageWarning)
  assert.ok(readFoodLog('{broken').storageWarning)
  assert.ok(readFoodLog('{}').storageWarning)
  assert.deepEqual(readFoodLog(null), { entries: [], storageWarning: '' })
})

test('dining links preserve food, date, meal period, and station without logging automatically', () => {
  const url = new URL(foodLogLink({ item, menu, meal, station }), 'https://app.example')
  assert.equal(url.pathname, '/log')
  assert.equal(url.searchParams.get('food'), 'cookie')
  assert.equal(url.searchParams.get('menuDate'), '2026-10-11')
  assert.equal(url.searchParams.get('period'), 'brunch')
  assert.equal(url.searchParams.get('station'), 'dessert')
  assert.equal(url.searchParams.get('meal'), null)
})

test('a dining period names the log meal; unclear names follow the time of day', () => {
  const at = (hour) => hour * 60
  assert.equal(mealForPeriod('Breakfast', at(18)), 'breakfast')
  assert.equal(mealForPeriod('Lunch', at(8)), 'lunch')
  assert.equal(mealForPeriod('Dinner', at(8)), 'dinner')
  assert.equal(mealForPeriod('Late Night', at(12)), 'snacks')
  assert.equal(mealForPeriod('Brunch', at(10)), 'lunch')
  assert.equal(mealForPeriod('Grill', at(12)), 'lunch')
  assert.equal(mealForPeriod('', at(19)), 'dinner')
})

test('one tap logs one serving of a dining food, unless a review is needed', () => {
  const options = { today: '2026-10-11', minute: 12 * 60 }
  const dinner = { id: 'dinner', name: 'Dinner' }
  const entry = quickDiningEntry(item, menu, dinner, station, options)
  assert.equal(entry.date, '2026-10-11')
  assert.equal(entry.meal, 'dinner')
  assert.equal(entry.servings, 1)
  assert.equal(entry.name, 'Cookie')
  assert.equal(entry.nutrients.calories, 640)
  assert.deepEqual(validateFoodEntry(entry, options.today), {})
  // A past menu logs to its own day.
  assert.equal(
    quickDiningEntry(item, menu, dinner, station, { ...options, today: '2026-10-12' }).date,
    '2026-10-11',
  )
  // Review instead: no published calories, or a menu for a day not yet here.
  assert.equal(quickDiningEntry({ ...item, nutrition: [] }, menu, dinner, station, options), null)
  assert.equal(
    quickDiningEntry(item, menu, dinner, station, { ...options, today: '2026-10-10' }),
    null,
  )
})

test('published amounts show like the totals: whole calories, sensible grams, text as written', () => {
  assert.equal(formatPublished({ id: 'calories', value: '398.596', unit: '' }), '399 kcal')
  assert.equal(formatPublished({ id: 'proteinContent', value: '35.874', unit: 'g' }), '35.9 g')
  assert.equal(formatPublished({ id: 'fatContent', value: '0.5', unit: 'g' }), '0.5 g')
  assert.equal(formatPublished({ id: 'sodiumContent', value: '650', unit: 'mg' }), '650 mg')
  assert.equal(formatPublished({ id: 'ironContent', value: '< 5', unit: 'mg' }), '< 5 mg')
  assert.equal(formatPublished({ id: 'servingSize', value: '4.6', unit: 'oz' }), '4.6 oz')
  assert.equal(formatPublished({ id: 'calciumContent', value: '20', unit: '%' }), '20 %')
})
