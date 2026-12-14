import assert from 'node:assert/strict'
import test from 'node:test'
import {
  campusToday,
  defaultMealId,
  diningMenuSummary,
  menuDateOptions,
  filterDiningMeals,
  formatDiningDate,
  isValidMenuDate,
  matchingSchools,
  normalizeDiningMenu,
  resolveDiningSchool,
  todayTimezoneFor,
  diningStatusOpen,
  extrasLast,
} from './dining.js'

const foods = [
  {
    id: 'rice',
    name: 'Rice bowl',
    description: '',
    ingredients: 'Rice, tofu',
    subStation: '',
    labels: ['Vegan'],
    nutrition: [],
  },
  {
    id: 'chicken',
    name: 'Chicken bowl',
    description: '',
    ingredients: '',
    subStation: '',
    labels: ['Information Unavailable'],
    nutrition: [],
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

test('the school cards filter by name, short name or dining hall', () => {
  const ids = (query) => matchingSchools(query).map((school) => school.id)
  assert.deepEqual(ids('purdue'), ['purdue'])
  assert.deepEqual(ids('UPenn'), ['penn'])
  assert.deepEqual(ids('crossroads'), ['uc-berkeley'])
  assert.deepEqual(ids('uc berkeley'), ['uc-berkeley'])
  assert.ok(ids('college').length > 3)
  assert.deepEqual(ids('no such campus'), [])
  assert.equal(matchingSchools('  ').length, matchingSchools('').length)
  for (const school of matchingSchools('')) {
    assert.equal(resolveDiningSchool(school.name)?.id, school.id)
    for (const alias of school.aliases) assert.ok(resolveDiningSchool(alias), alias)
  }
})

test('keeps the campus date in Pacific Time', () => {
  // The zone is explicit: with no school saved, the default is the device zone (Q12).
  assert.equal(campusToday(new Date('2026-10-12T01:00:00Z'), 'America/Los_Angeles'), '2026-10-11')
})

test('searches ingredients and stations and uses only published dietary labels', () => {
  assert.equal(filterDiningMeals(meals, { search: ' TOFU ' })[0].stations[0].items[0].id, 'rice')
  assert.equal(filterDiningMeals(meals, { search: 'grill' })[0].stations[0].items.length, 2)
  assert.equal(filterDiningMeals(meals, { dietaryLabel: 'Vegan' })[0].stations[0].items.length, 1)
  assert.deepEqual(filterDiningMeals(meals, { dietaryLabel: 'Vegetarian' }), [])
  assert.deepEqual(filterDiningMeals(meals, { mealId: 'breakfast' }), [])
  assert.equal(meals[0].stations[0].items.length, 2)
})

const goodMenu = {
  school: { id: 'pacific', name: 'University of the Pacific' },
  cafe: { name: 'Marketplace', currentStatus: 'Open' },
  timezone: 'America/Los_Angeles',
  date: '2026-12-05',
  fetchedAt: '2026-12-05T18:00:00.000Z',
  stale: false,
  availableDates: [{ date: '2026-12-05', label: 'Today' }],
  hours: { daily: [{ label: 'Lunch', hours: '11-2' }], weekly: [] },
  otherCafes: [],
  meals,
}

test('a valid menu passes through unchanged', () => {
  assert.deepEqual(normalizeDiningMenu(goodMenu, 'pacific'), goodMenu)
})

test('an HTML page or other non-object reply becomes an error, not a crash', () => {
  for (const reply of ['<!doctype html><html></html>', null, undefined, [], 42]) {
    assert.throws(
      () => normalizeDiningMenu(reply, 'pacific'),
      (error) => {
        assert.equal(error.status, 502)
        assert.match(error.message, /unexpected reply/)
        return true
      },
    )
  }
})

test('empty or broken menu parts become safe empty values', () => {
  const menu = normalizeDiningMenu(
    {
      availableDates: [],
      fetchedAt: 'not a date',
      timezone: 'Mars/Olympus',
      date: '2026-02-31',
      hours: 'closed',
      meals: [
        null,
        {
          id: 7,
          stations: [
            {
              items: [
                { id: 'x', name: 'Soup', labels: 'Vegan' },
                'junk',
                // A food with no name says nothing a student can use (MIT publishes some).
                { id: 'y', name: null },
                { id: 'z', name: '  ' },
              ],
            },
          ],
        },
      ],
    },
    'uc-davis',
  )
  assert.deepEqual(menu.availableDates, [])
  assert.equal(menu.fetchedAt, null)
  assert.equal(menu.timezone, 'America/Los_Angeles')
  assert.equal(menu.date, '')
  assert.deepEqual(menu.hours, { daily: [], weekly: [] })
  assert.deepEqual(menu.otherCafes, [])
  assert.equal(menu.school.id, 'uc-davis')
  assert.equal(menu.meals.length, 1)
  assert.equal(menu.meals[0].id, '7')
  assert.equal(menu.meals[0].stations[0].items.length, 1)
  const item = menu.meals[0].stations[0].items[0]
  assert.equal(item.name, 'Soup')
  assert.deepEqual(item.labels, [])
  // The normalized menu can be filtered and formatted without throwing.
  assert.doesNotThrow(() => filterDiningMeals(menu.meals, { search: 'x' }))
  for (const option of menu.availableDates) formatDiningDate(option.date)
})

test('invalid dates are dropped from the date list', () => {
  const menu = normalizeDiningMenu({
    availableDates: [
      { date: '2026-12-05', label: 'ok' },
      { date: '2026-13-01' },
      { date: '../etc' },
      { date: 20261205 },
      'nope',
    ],
  })
  assert.deepEqual(
    menu.availableDates.map((option) => option.date),
    ['2026-12-05'],
  )
  assert.equal(isValidMenuDate('2028-02-29'), true)
  assert.equal(isValidMenuDate('2026-02-29'), false)
})

test('opens today on the meal being served now, else the next, else the last', () => {
  const menu = {
    date: '2026-10-12',
    timezone: 'America/Los_Angeles',
    meals: [
      { id: 'b', hours: '7:00 am - 10:00 am' },
      { id: 'l', hours: '11:00 am - 2:00 pm' },
      { id: 'd', hours: '5:00 pm - 8:00 pm' },
    ],
  }
  // 2026-10-12 is PDT (UTC-7).
  const at = (time) => new Date(`2026-10-12T${time}-07:00`)
  assert.equal(defaultMealId(menu, at('06:00')), 'b')
  assert.equal(defaultMealId(menu, at('08:30')), 'b')
  assert.equal(defaultMealId(menu, at('12:00')), 'l')
  assert.equal(defaultMealId(menu, at('15:21')), 'd')
  assert.equal(defaultMealId(menu, at('22:00')), 'd')
})

test('today without hours opens on the meal named for the time of day', () => {
  const menu = {
    date: '2026-10-12',
    timezone: 'America/Los_Angeles',
    meals: [
      { id: 'b', name: 'Breakfast', hours: '' },
      { id: 'l', name: 'Lunch', hours: '' },
      { id: 'd', name: 'Dinner', hours: '' },
    ],
  }
  const at = (time) => new Date(`2026-10-12T${time}-07:00`)
  assert.equal(defaultMealId(menu, at('07:00')), 'b')
  assert.equal(defaultMealId(menu, at('12:30')), 'l')
  assert.equal(defaultMealId(menu, at('17:45')), 'd')
  assert.equal(defaultMealId(menu, at('23:30')), 'd')
  // Brunch covers late morning when there is no breakfast.
  const weekend = { ...menu, meals: [menu.meals[2], { id: 'br', name: 'Brunch', hours: '' }] }
  assert.equal(defaultMealId(weekend, at('11:00')), 'br')
  assert.equal(defaultMealId(weekend, at('18:00')), 'd')
  // Names that say nothing about the time still start with the first meal.
  const stations = {
    ...menu,
    meals: [
      { id: 'g', name: 'Grill' },
      { id: 'p', name: 'Pizza' },
    ],
  }
  assert.equal(defaultMealId(stations, at('18:00')), 'g')
})

test('other dates and unreadable hours start with the first meal', () => {
  const meals = [
    { id: 'b', hours: '7:00 am - 10:00 am' },
    { id: 'd', hours: '5:00 pm - 8:00 pm' },
  ]
  const evening = new Date('2026-10-12T18:00:00-07:00')
  const base = { timezone: 'America/Los_Angeles', meals }
  assert.equal(defaultMealId({ ...base, date: '2026-10-13' }, evening), 'b')
  assert.equal(
    defaultMealId({ ...base, date: '2026-10-12', meals: [{ id: 'x', hours: 'Varies' }] }, evening),
    'x',
  )
  assert.equal(defaultMealId({ ...base, date: '2026-10-12', meals: [] }, evening), 'all')
  assert.equal(defaultMealId(null, evening), 'all')
})

test('today follows the saved school, else the device zone (issue 85)', () => {
  assert.equal(todayTimezoneFor('harvard', 'Pacific/Auckland'), 'America/New_York')
  assert.equal(todayTimezoneFor(null, 'America/New_York'), 'America/New_York')
  assert.equal(todayTimezoneFor('no-such-school', 'Asia/Kolkata'), 'Asia/Kolkata')
  assert.equal(todayTimezoneFor(null, 'Not/AZone'), 'America/Los_Angeles')
  assert.equal(todayTimezoneFor(null, undefined), 'America/Los_Angeles')
  // 10 pm in New York is already tomorrow in Auckland, and still today in LA.
  const now = new Date('2026-12-06T03:00:00Z')
  const days = ['America/New_York', 'America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Auckland'].map(
    (zone) => campusToday(now, todayTimezoneFor(null, zone)),
  )
  assert.deepEqual(days, ['2026-12-05', '2026-12-05', '2026-12-06', '2026-12-06'])
})

test('menu summary counts items and stations, and opens stations only when useful', () => {
  const station = (count) => ({ items: Array.from({ length: count }, (_, id) => ({ id })) })
  const few = [{ stations: [station(2), station(1)] }]
  assert.deepEqual(diningMenuSummary(few), { itemCount: 3, stationCount: 2, stationsOpen: true })
  const many = [{ stations: [station(1), station(1)] }, { stations: [station(4), station(0)] }]
  assert.deepEqual(diningMenuSummary(many), {
    itemCount: 6,
    stationCount: 4,
    stationsOpen: false,
  })
  assert.equal(diningMenuSummary(many, { search: ' rice ' }).stationsOpen, true)
  assert.equal(diningMenuSummary(many, { search: '   ' }).stationsOpen, false)
  assert.equal(diningMenuSummary(many, { dietaryLabel: 'Vegan' }).stationsOpen, true)
  assert.deepEqual(diningMenuSummary([]), { itemCount: 0, stationCount: 0, stationsOpen: true })
})

test('menu date options always include the chosen date, first when it is not published', () => {
  const published = [
    { date: '2026-12-07', label: 'Mon' },
    { date: '2026-12-08', label: 'Tue' },
  ]
  assert.equal(menuDateOptions(published, '2026-12-08'), published)
  const options = menuDateOptions(published, '2026-12-20')
  assert.deepEqual(
    options.map((option) => option.date),
    ['2026-12-20', '2026-12-07', '2026-12-08'],
  )
  assert.equal(options[0].label, formatDiningDate('2026-12-20'))
})

test('the status line counts as open only when the site says it is serving', () => {
  for (const open of ['Serving Lunch Til 2:00 pm', 'Serving Open Til 2:00 pm', 'Open', 'Open now'])
    assert.equal(diningStatusOpen(open), true, open)
  for (const closed of [
    'Currently Closed',
    'Opens at 5:00 pm',
    'Closed for the day',
    '',
    undefined,
  ])
    assert.equal(diningStatusOpen(closed), false, String(closed))
})

test('dessert, topping and drink stations come after the meals, otherwise in menu order', () => {
  const names = [
    'Sweets Breakfast',
    'Grill',
    'Desserts',
    'Breakfast toppings',
    'Bakery',
    'Beverages',
    'Ice cream',
    'Soup station',
    'The flatiron sauces',
    'Condiments',
    'Frozen Treats',
    'Dressings',
    'Salad Bar',
  ]
  const stations = names.map((name, index) => ({ id: `s${index}`, name, items: [] }))
  assert.deepEqual(
    extrasLast(stations).map((station) => station.name),
    [
      'Grill',
      'Bakery',
      'Soup station',
      'Salad Bar',
      'Sweets Breakfast',
      'Desserts',
      'Breakfast toppings',
      'Beverages',
      'Ice cream',
      'The flatiron sauces',
      'Condiments',
      'Frozen Treats',
      'Dressings',
    ],
  )
  // A menu with no such stations keeps its order (and its array).
  const plain = stations.filter((station) => ['Grill', 'Bakery'].includes(station.name))
  assert.equal(extrasLast(plain), plain)
})

test('the menu puts dessert stations last in every meal', () => {
  const menu = normalizeDiningMenu({
    meals: [
      {
        id: 'lunch',
        name: 'Lunch',
        stations: [
          { id: 'd', name: 'Desserts', items: [] },
          { id: 'g', name: 'Grill', items: [] },
        ],
      },
    ],
  })
  assert.deepEqual(
    menu.meals[0].stations.map((station) => station.id),
    ['g', 'd'],
  )
})
