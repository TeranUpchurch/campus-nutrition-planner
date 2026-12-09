import assert from 'node:assert/strict'
import test from 'node:test'
import {
  knownTotal,
  mealStatusLabel,
  partlyKnown,
  planMinute,
  planSourceUrl,
  reviewPortions,
  updatePortion,
} from './plannerView.js'

test('future days have every meal ahead, past days none, today uses the campus clock', () => {
  const now = new Date('2026-12-09T20:30:00Z') // 12:30 pm in Los Angeles
  assert.equal(planMinute('2026-12-10', '2026-12-09', now, 'America/Los_Angeles'), 0)
  assert.equal(planMinute('2026-12-08', '2026-12-09', now, 'America/Los_Angeles'), 1440)
  assert.equal(planMinute('2026-12-09', '2026-12-09', now, 'America/Los_Angeles'), 750)
  assert.equal(planMinute('2026-12-09', '2026-12-09', now, 'America/New_York'), 930)
})

test('a meal is labelled logged, then passed, then needing a time, then suggested', () => {
  assert.equal(
    mealStatusLabel({ logged: true, expired: true, timingConflict: true }),
    'Food logged',
  )
  assert.equal(mealStatusLabel({ expired: true, timingConflict: true }), 'Service window passed')
  assert.equal(mealStatusLabel({ timingConflict: true }), 'Choose an eating time')
  assert.equal(mealStatusLabel({}), 'Suggested meal')
})

test('the eaten-foods review starts from the plan and changes one food at a time', () => {
  const portions = reviewPortions({ foods: [{ servings: 1 }, { servings: 1.5 }] })
  assert.deepEqual(portions, [
    { included: true, servings: '1' },
    { included: true, servings: '1.5' },
  ])
  const changed = updatePortion(portions, 1, { included: false })
  assert.deepEqual(changed[1], { included: false, servings: '1.5' })
  assert.equal(changed[0], portions[0])
  assert.deepEqual(portions[1], { included: true, servings: '1.5' })
})

test('totals show only when every logged food publishes the nutrient', () => {
  const summary = { totals: { calories: 500 }, knownCounts: { calories: 2, protein: 1 }, count: 2 }
  assert.equal(knownTotal(summary, 'calories'), 500)
  assert.equal(knownTotal(summary, 'fat'), null)
  assert.equal(knownTotal(summary, 'protein'), 0)
  assert.equal(knownTotal({ totals: {}, knownCounts: {}, count: 0 }, 'fat'), 0)
  assert.equal(partlyKnown(summary, 'protein'), true)
  assert.equal(partlyKnown(summary, 'calories'), false)
})

test("the official menu link uses the plan's own menu, then its cafe", () => {
  const cafe = { sourceUrl: 'https://dining.example.edu/cafe' }
  assert.equal(
    planSourceUrl({ menu: { sourceUrl: 'https://dining.example.edu/menu', cafe } }),
    'https://dining.example.edu/menu',
  )
  assert.equal(planSourceUrl({ menu: { sourceUrl: '', cafe } }), 'https://dining.example.edu/cafe')
  assert.equal(planSourceUrl({ menu: {} }), '')
  assert.equal(planSourceUrl(null), '')
})
