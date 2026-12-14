import assert from 'node:assert/strict'
import test from 'node:test'
import { diningPicks, mealsLeftFrom } from './diningPicks.js'

const food = (id, name, calories, protein, labels = [], ingredients = '') => ({
  id,
  name,
  labels,
  ingredients,
  description: '',
  nutrition: [
    { id: 'calories', label: 'Calories', value: String(calories), unit: '' },
    { id: 'proteinContent', label: 'Protein', value: String(protein), unit: 'g' },
  ],
})
const dinner = {
  id: 'd',
  name: 'Dinner',
  stations: [
    {
      id: 'grill',
      name: 'Grill',
      items: [
        food('1', 'Grilled chicken breast', 280, 42),
        food('2', 'Double bacon burger', 1150, 55),
        food('3', 'Tofu stir fry bowl', 450, 24, ['Vegan']),
        food('4', 'Chocolate cake', 420, 5),
        food('5', 'Ranch dressing', 140, 1),
        food('9', 'Tuna scoop', 110, 25),
      ],
    },
    {
      id: 'pasta',
      name: 'Pasta',
      items: [
        food('6', 'Turkey meatball sandwich', 610, 36),
        food('7', 'Grilled chicken breast', 280, 42),
        { ...food('8', 'Chef special', 0, 0), nutrition: [] },
      ],
    },
  ],
}
const omnivore = { dietPreference: 'omnivore', restrictions: [] }

test('picks the most protein for the calories that fit this meal', () => {
  const { budget, picks } = diningPicks(dinner, {
    caloriesLeft: 900,
    mealsLeft: 1,
    profile: omnivore,
  })
  assert.equal(budget, 900)
  // Chicken (60% of calories from protein) beats the sandwich and the bowl;
  // the 1,150 kcal burger is over the budget; cake and dressing are not meals;
  // a 110 kcal scoop of tuna is a topping, not a meal; the same chicken at a
  // second station is listed once; no nutrition, no pick.
  assert.deepEqual(
    picks.map((pick) => pick.item.name),
    ['Grilled chicken breast', 'Turkey meatball sandwich', 'Tofu stir fry bowl'],
  )
  assert.deepEqual(
    { calories: picks[0].calories, protein: picks[0].protein, station: picks[0].station.name },
    { calories: 280, protein: 42, station: 'Grill' },
  )
})

test('the calories left are shared across the meals still to come, up to a cap', () => {
  assert.equal(
    diningPicks(dinner, { caloriesLeft: 1500, mealsLeft: 3, profile: omnivore }).budget,
    500,
  )
  assert.equal(
    diningPicks(dinner, { caloriesLeft: 3000, mealsLeft: 1, profile: omnivore }).budget,
    1000,
  )
  // Little or nothing left: no picks rather than tiny ones.
  assert.deepEqual(
    diningPicks(dinner, { caloriesLeft: 120, mealsLeft: 1, profile: omnivore }).picks,
    [],
  )
})

test('a diet or allergy needs the label that proves a food fits', () => {
  const vegan = diningPicks(dinner, {
    caloriesLeft: 900,
    mealsLeft: 1,
    profile: { dietPreference: 'vegan', restrictions: [] },
  })
  assert.deepEqual(
    vegan.picks.map((pick) => pick.item.name),
    ['Tofu stir fry bowl'],
  )
  const nutFree = diningPicks(dinner, {
    caloriesLeft: 900,
    mealsLeft: 1,
    profile: { dietPreference: 'omnivore', restrictions: ['nuts'] },
  })
  assert.deepEqual(nutFree.picks, [])
})

test('meals left counts this meal and the main meals after it', () => {
  assert.equal(mealsLeftFrom('Breakfast'), 3)
  assert.equal(mealsLeftFrom('Brunch'), 2)
  assert.equal(mealsLeftFrom('Lunch'), 2)
  assert.equal(mealsLeftFrom('Dinner'), 1)
  assert.equal(mealsLeftFrom('Late Night'), 1)
  assert.equal(mealsLeftFrom('Grill'), 1)
})

test('on a tie, the food closer to the meal budget comes first', () => {
  const meal = {
    name: 'Lunch',
    stations: [
      {
        id: 's',
        name: 'Deli',
        items: [food('a', 'Turkey sandwich', 200, 20), food('b', 'Chicken sandwich', 400, 40)],
      },
    ],
  }
  const { picks } = diningPicks(meal, { caloriesLeft: 900, mealsLeft: 1, profile: omnivore })
  assert.deepEqual(
    picks.map((pick) => pick.item.name),
    ['Chicken sandwich', 'Turkey sandwich'],
  )
})

test('a pick gets at least 15% of its calories from protein', () => {
  const breakfast = {
    id: 'b',
    name: 'Breakfast',
    stations: [
      {
        id: 'grill',
        name: 'Grill',
        items: [
          food('1', 'Pork sausage', 200, 5),
          food('2', 'Chorizo potato breakfast bowl', 270, 8),
          food('3', 'Bacon egg and cheese biscuit', 285, 11),
        ],
      },
    ],
  }
  const { picks } = diningPicks(breakfast, { caloriesLeft: 2100, mealsLeft: 3, profile: null })
  // 10% and 12% are not protein picks; 15.4% is.
  assert.deepEqual(
    picks.map((pick) => pick.item.name),
    ['Bacon egg and cheese biscuit'],
  )
})
