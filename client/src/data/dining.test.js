import assert from 'node:assert/strict'
import test from 'node:test'
import { campusToday, filterDiningMeals, resolveDiningSchool } from './dining.js'

const foods = [
  {
    id: 'rice',
    name: 'Rice bowl',
    description: '',
    ingredients: 'Rice, tofu',
    subStation: '',
    labels: ['Vegan'],
  },
  {
    id: 'chicken',
    name: 'Chicken bowl',
    description: '',
    ingredients: '',
    subStation: '',
    labels: ['Information Unavailable'],
  },
]
const meals = [{ id: '3', name: 'Lunch', stations: [{ id: 'grill', name: 'Grill', items: foods }] }]

test('accepts Pacific names and aliases while rejecting unsupported schools', () => {
  for (const name of [
    'University of the Pacific',
    ' UOP ',
    'pacific',
    'UNIVERSITY  OF THE PACIFIC',
  ])
    assert.equal(resolveDiningSchool(name)?.id, 'pacific')
  assert.equal(resolveDiningSchool('Another University'), null)
})

test('keeps the campus date in Pacific Time', () => {
  assert.equal(campusToday(new Date('2026-10-12T01:00:00Z')), '2026-10-11')
})

test('searches ingredients and stations and uses only published dietary labels', () => {
  assert.equal(filterDiningMeals(meals, { search: ' TOFU ' })[0].stations[0].items[0].id, 'rice')
  assert.equal(filterDiningMeals(meals, { search: 'grill' })[0].stations[0].items.length, 2)
  assert.equal(filterDiningMeals(meals, { dietaryLabel: 'Vegan' })[0].stations[0].items.length, 1)
  assert.deepEqual(filterDiningMeals(meals, { dietaryLabel: 'Vegetarian' }), [])
  assert.deepEqual(filterDiningMeals(meals, { mealId: 'breakfast' }), [])
  assert.equal(meals[0].stations[0].items.length, 2)
})
