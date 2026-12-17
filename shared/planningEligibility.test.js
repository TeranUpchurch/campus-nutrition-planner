import assert from 'node:assert/strict'
import test from 'node:test'
import { DIET_PREFERENCES, RESTRICTION_OPTIONS } from './profile.js'
import { eligibleFood, filtersByLabel } from './planningEligibility.js'

// A food with no conflicting ingredient, so only its labels decide.
const rice = { name: 'Steamed rice', ingredients: 'rice, water', description: '', labels: [] }
const omnivore = { dietPreference: 'omnivore', restrictions: [] }
const eligible = (labels, profile) => eligibleFood({ ...rice, labels }, profile).eligible

// Each restriction and the source labels that count as positive evidence for it.
const RESTRICTION_LABELS = {
  dairy: ['Dairy Free', 'Milk Free', 'Vegan'],
  gluten: ['Gluten Free'],
  nuts: ['Nut Free'],
  soy: ['Soy Free'],
  eggs: ['Egg Free', 'Vegan'],
  shellfish: ['Shellfish Free', 'Vegan', 'Vegetarian'],
  fish: ['Fish Free', 'Vegan', 'Vegetarian'],
  sesame: ['Sesame Free'],
  pork: ['Pork Free', 'Vegan', 'Vegetarian', 'Halal', 'Kosher'],
  alcohol: ['Alcohol Free', 'Halal'],
  caffeine: ['Caffeine Free'],
  spicy: ['Mild', 'Not Spicy'],
}

test('every restriction needs a positive label; without one the food is left out', () => {
  assert.deepEqual(
    Object.keys(RESTRICTION_LABELS).sort(),
    RESTRICTION_OPTIONS.map((option) => option.value).sort(),
  )
  for (const [restriction, labels] of Object.entries(RESTRICTION_LABELS)) {
    const profile = { ...omnivore, restrictions: [restriction] }
    assert.equal(eligible([], profile), false, `${restriction} without a label`)
    assert.equal(eligible(['Local'], profile), false, `${restriction} with an unrelated label`)
    for (const label of labels)
      assert.equal(eligible([label], profile), true, `${restriction} ${label}`)
  }
  // Labels are matched loosely on case, hyphens and underscores.
  assert.equal(eligible(['gluten-free'], { ...omnivore, restrictions: ['gluten'] }), true)
  assert.equal(eligible(['NUT_FREE'], { ...omnivore, restrictions: ['nuts'] }), true)
  // Two restrictions need evidence for both.
  const both = { ...omnivore, restrictions: ['nuts', 'soy'] }
  assert.equal(eligible(['Nut Free'], both), false)
  assert.equal(eligible(['Nut Free', 'Soy Free'], both), true)
})

// Each diet and the labels that let a food through; null means no label is needed.
const DIET_LABELS = {
  omnivore: null,
  flexitarian: null,
  mediterranean: null,
  keto: null,
  vegan: ['Vegan'],
  vegetarian: ['Vegetarian', 'Vegan'],
  pescatarian: ['Pescatarian', 'Vegetarian', 'Vegan'],
  halal: ['Halal'],
  kosher: ['Kosher'],
  paleo: ['Paleo'],
}

test('label-checked diets need a positive label; the others do not filter by label', () => {
  assert.deepEqual(
    Object.keys(DIET_LABELS).sort(),
    DIET_PREFERENCES.map((option) => option.value).sort(),
  )
  for (const [dietPreference, labels] of Object.entries(DIET_LABELS)) {
    const profile = { dietPreference, restrictions: [] }
    if (labels === null) {
      assert.equal(eligible([], profile), true, `${dietPreference} without a label`)
      continue
    }
    assert.equal(eligible([], profile), false, `${dietPreference} without a label`)
    assert.equal(eligible(['Local'], profile), false, `${dietPreference} with an unrelated label`)
    for (const label of labels)
      assert.equal(eligible([label], profile), true, `${dietPreference} ${label}`)
  }
  // A vegetarian label is not enough for vegan.
  assert.equal(eligible(['Vegetarian'], { dietPreference: 'vegan', restrictions: [] }), false)
})

test('filtersByLabel is true exactly when eligibleFood needs labels', () => {
  for (const { value: dietPreference } of DIET_PREFERENCES) {
    const profile = { dietPreference, restrictions: [] }
    assert.equal(filtersByLabel(profile), !eligible([], profile), dietPreference)
    assert.equal(filtersByLabel({ ...profile, restrictions: ['nuts'] }), true, dietPreference)
  }
  assert.equal(filtersByLabel({ dietPreference: 'flexitarian', restrictions: [] }), false)
  assert.equal(filtersByLabel({ dietPreference: 'paleo', restrictions: [] }), true)
})
