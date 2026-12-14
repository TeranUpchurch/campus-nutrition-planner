import assert from 'node:assert/strict'
import test from 'node:test'
import { initialLogFoodState, logFoodReducer } from './logFoodState.js'

const params = (query = '') => new URLSearchParams(query)
const start = (query) =>
  initialLogFoodState({ params: params(query), today: '2026-12-07', defaultMeal: 'lunch' })
const oatmeal = {
  id: 'e1',
  name: 'Oatmeal',
  date: '2026-12-06',
  meal: 'breakfast',
  source: 'common',
  servings: 1,
  serving: '1 cup',
  ingredients: '',
  common: { fdcId: 123 },
  nutrients: { calories: 150 },
}

test('starts on today, the meal for the time of day and common foods', () => {
  const state = start()
  assert.equal(state.date, '2026-12-07')
  assert.equal(state.meal, 'lunch')
  assert.equal(state.source, 'common')
  assert.deepEqual(state.errors, {})
  assert.equal(state.undo, null)
})

test('a link can choose the meal and the source; unknown values are ignored', () => {
  assert.equal(start('meal=dinner').meal, 'dinner')
  assert.equal(start('meal=brunch').meal, 'lunch')
  assert.equal(start('source=dining').source, 'dining')
  assert.equal(start('source=manual').source, 'manual')
  assert.equal(start('source=other').source, 'common')
})

test('changing the date clears errors and the message; changing the meal clears errors', () => {
  const busy = { ...start(), errors: { meal: 'Choose a meal.' }, message: 'Saved.' }
  const dated = logFoodReducer(busy, { type: 'date', date: '2026-12-01' })
  assert.equal(dated.date, '2026-12-01')
  assert.deepEqual(dated.errors, {})
  assert.equal(dated.message, '')
  const meal = logFoodReducer(busy, { type: 'meal', meal: 'snack' })
  assert.equal(meal.meal, 'snack')
  assert.deepEqual(meal.errors, {})
  assert.equal(meal.message, 'Saved.')
})

test('saving a new food offers to undo the add', () => {
  const state = logFoodReducer(
    { ...start(), errors: { name: 'x' } },
    { type: 'saved', entry: oatmeal, saved: oatmeal },
  )
  assert.equal(state.message, 'Oatmeal added to breakfast.')
  assert.deepEqual(state.undo, { type: 'add', entry: oatmeal })
  assert.deepEqual(state.errors, {})
  const undone = logFoodReducer(state, { type: 'undone' })
  assert.equal(undone.message, 'Oatmeal removed.')
  assert.equal(undone.undo, null)
})

test('editing loads the entry, and saving keeps the previous version for undo', () => {
  const editing = logFoodReducer({ ...start(), message: 'old' }, { type: 'edit', entry: oatmeal })
  assert.equal(editing.editing, oatmeal)
  assert.equal(editing.date, '2026-12-06')
  assert.equal(editing.meal, 'breakfast')
  assert.equal(editing.source, 'common')
  assert.equal(editing.message, '')
  const changed = { ...oatmeal, servings: 2 }
  const saved = logFoodReducer(editing, { type: 'saved', entry: changed, saved: changed })
  assert.equal(saved.message, 'Oatmeal updated to breakfast.')
  assert.deepEqual(saved.undo, { type: 'edit', entry: changed, previous: oatmeal })
  assert.equal(saved.editing, null)
  assert.equal(logFoodReducer(saved, { type: 'undone' }).message, 'Change to Oatmeal undone.')
})

test('removing offers a restore, and closes the editor only for the removed entry', () => {
  const editing = logFoodReducer(start(), { type: 'edit', entry: oatmeal })
  const other = logFoodReducer(editing, { type: 'removed', entry: { ...oatmeal, id: 'e2' } })
  assert.equal(other.editing, oatmeal)
  const same = logFoodReducer(editing, { type: 'removed', entry: oatmeal })
  assert.equal(same.editing, null)
  assert.equal(same.message, 'Oatmeal removed.')
  assert.equal(logFoodReducer(same, { type: 'undone' }).message, 'Oatmeal restored.')
})

test('logging a recent food again uses today and keeps the chosen meal', () => {
  const state = logFoodReducer(
    { ...start(), date: '2026-12-01' },
    { type: 'repeat', entry: oatmeal, today: '2026-12-07' },
  )
  assert.equal(state.date, '2026-12-07')
  assert.equal(state.meal, 'lunch')
  assert.equal(state.repeating.date, '2026-12-07')
  assert.equal(state.repeating.meal, 'lunch')
  assert.equal(state.editing, null)
  const noMeal = logFoodReducer(
    { ...start(), meal: '' },
    { type: 'repeat', entry: oatmeal, today: '2026-12-07' },
  )
  assert.equal(noMeal.meal, 'breakfast')
})

test('switching source or cancelling closes the editor; undo with nothing to undo is a no-op', () => {
  const editing = logFoodReducer(start(), { type: 'edit', entry: oatmeal })
  const switched = logFoodReducer(editing, { type: 'source', source: 'manual' })
  assert.equal(switched.source, 'manual')
  assert.equal(switched.editing, null)
  assert.equal(logFoodReducer(editing, { type: 'cancel' }).editing, null)
  const state = start()
  assert.equal(logFoodReducer(state, { type: 'undone' }), state)
  assert.throws(() => logFoodReducer(state, { type: 'nope' }), /Unknown Log Food action/)
})

test('a link can open Log Food on a past day, never a future one', () => {
  assert.equal(start('date=2026-12-05').date, '2026-12-05')
  assert.equal(start('date=2026-12-08').date, '2026-12-07')
  assert.equal(start('date=nonsense').date, '2026-12-07')
  assert.equal(start('').date, '2026-12-07')
})

test('a copy can be undone, and says how many foods it covered', () => {
  const copied = logFoodReducer(start(), {
    type: 'copied',
    ids: ['c1', 'c2'],
    key: '2026-12-06>2026-12-07>day',
    day: 'today',
  })
  assert.equal(copied.message, '2 foods copied to today.')
  assert.deepEqual(copied.undo, {
    type: 'copy',
    ids: ['c1', 'c2'],
    key: '2026-12-06>2026-12-07>day',
  })
  const undone = logFoodReducer(copied, { type: 'undone' })
  assert.equal(undone.undo, null)
  assert.equal(undone.message, 'Copy undone; 2 foods removed.')
})

test('a link can open a logged food for editing (?edit=id); an unknown id is ignored', () => {
  const open = (query) =>
    initialLogFoodState({
      params: params(query),
      today: '2026-12-07',
      defaultMeal: 'lunch',
      entries: [oatmeal],
    })
  const editing = open('edit=e1')
  assert.equal(editing.editing, oatmeal)
  assert.equal(editing.date, '2026-12-06')
  assert.equal(editing.meal, 'breakfast')
  assert.equal(editing.source, 'common')
  const unknown = open('edit=nope')
  assert.equal(unknown.editing, null)
  assert.equal(unknown.meal, 'lunch')
})
