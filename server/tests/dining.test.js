const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const { DINING_SCHOOLS } = require('../src/data/diningSchools')
const { parseBonAppetitMenu } = require('../src/services/bonAppetitParser')
const {
  createDiningService,
  campusDate,
  isValidDate,
  USER_AGENT,
} = require('../src/services/diningService')
const { createDiningRouter } = require('../src/routes/diningRoutes')
const { parseDavis, parseTexas, parseUcla } = require('../src/services/campusMenuSources')

const school = DINING_SCHOOLS.pacific
const date = '2026-10-11'
const items = {
  rice: {
    id: 'rice',
    label: 'Rice &amp; beans }; "special"',
    description: 'A <b>simple</b> bowl',
    ingredients: '<script>doNotRun()</script>rice, beans &amp; herbs',
    cor_icon: { 1: 'Vegetarian' },
    nutrition_details: {
      calories: { label: 'Calories', value: '120', unit: '' },
      servingSize: { label: 'Serving Size', value: '4.6', unit: 'oz' },
      sodiumContent: { label: 'Sodium', value: '< 5', unit: 'mg' },
      fatContent: { label: 'Total Fat', value: 0, unit: 'g' },
      proteinContent: { label: 'Protein', value: '', unit: 'g' },
    },
  },
  sandwich: {
    id: 'sandwich',
    label: 'Sandwich',
    nutrition: { kcal: '' },
    ingredients: '',
    cor_icon: { 262: 'Information Unavailable' },
  },
}
const meal = {
  id: '2',
  label: 'Brunch',
  time_formatted: '9:00 am - 2:00 pm',
  stations: [{ id: '10', label: 'Grill', items: ['rice', 'sandwich'] }],
}
function page(menuItems = items, meals = [meal]) {
  return `<section id="cafe-hours"><ul class="site-panel__cafeinfo-hours"><li><span class="pull-left">Brunch</span><span class="pull-right">9:00 am - 2:00 pm</span></li></ul><ul><li class="day-part"><span class="pull-left">Breakfast</span><span class="pull-right">Mon-Fri, 7:00 am - 10:00 am</span></li></ul><a href="https://legacy.cafebonappetit.com/weekly-menu/630019">Weekly menu</a></section><div id="site-panel__cafenav-popup--days"><a href="${school.cafe.sourceUrl}${date}/">Today</a></div><div id="site-panel__cafenav-popup--cafes"><a href="https://pacific.cafebonappetit.com/cafe/river-room/">River Room</a><a href="javascript:alert(1)">Unsafe</a></div><script>Bamco.menu_items = ${JSON.stringify(menuItems)};${meals.map((value) => `Bamco.dayparts['${value.id}'] = ${JSON.stringify(value)};`).join('')}</script>`
}
const response = (html = page()) =>
  new Response(html, { headers: { 'Content-Type': 'text/html; charset=UTF-8' } })
const startTime = '2026-10-12T01:00:00Z'

test('parses source hours, dates, stations, safe links, and literal braces inside menu text', () => {
  const menu = parseBonAppetitMenu(page(), { school, date })
  const food = menu.meals[0].stations[0].items[0]
  assert.equal(food.name, 'Rice & beans }; "special"')
  assert.equal(food.description, 'A simple bowl')
  assert.equal(food.ingredients, 'rice, beans & herbs')
  assert.equal(menu.hours.daily[0].hours, '9:00 am - 2:00 pm')
  assert.match(menu.hours.weekly[0].hours, /Mon-Fri/)
  assert.deepEqual(menu.availableDates, [{ date, label: 'Today' }])
  assert.equal(menu.otherCafes.length, 1)
  assert.equal(menu.cafe.weeklyMenuUrl, 'https://legacy.cafebonappetit.com/weekly-menu/630019')
})

test('preserves serving sizes, zeroes, inequality values, and missing nutrition', () => {
  const foods = parseBonAppetitMenu(page(), { school, date }).meals[0].stations[0].items
  for (const [id, value] of [
    ['sodiumContent', '< 5'],
    ['fatContent', '0'],
    ['servingSize', '4.6'],
  ])
    assert.equal(foods[0].nutrition.find((entry) => entry.id === id).value, value)
  assert.equal(
    foods[0].nutrition.some((value) => value.id === 'proteinContent'),
    false,
  )
  assert.deepEqual(foods[1].nutrition, [])
  assert.deepEqual(foods[1].labels, ['Information Unavailable'])
})

test('accepts unpublished menus and rejects changed or incomplete source data', () => {
  assert.deepEqual(parseBonAppetitMenu(page({}, []), { school, date }).meals, [])
  assert.throws(() => parseBonAppetitMenu('<html>Unavailable</html>', { school, date }))
  assert.throws(() => parseBonAppetitMenu(page({}, [meal]), { school, date }))
  assert.equal(
    parseBonAppetitMenu(page().replace(/<a href="https:\/\/legacy[^<]+<\/a>/, ''), { school, date })
      .cafe.weeklyMenuUrl,
    null,
  )
})

test('a café closed for the day (no menu data, no meal panels) is an empty day, not an error', () => {
  const closed = `<section class="site-panel site-panel--cafenav"><div id="site-panel__cafenav-popup--days"><a href="${school.cafe.sourceUrl}${date}/">Today</a></div></section><section id="cafe-hours" class="site-panel site-panel--cafeinfo"><ul class="site-panel__cafeinfo-hours"></ul></section>`
  const menu = parseBonAppetitMenu(closed, { school, date })
  assert.deepEqual(menu.meals, [])
  assert.deepEqual(
    menu.availableDates.map((option) => option.date),
    [date],
  )
  // Meal panels without menu data, or a page without the café menu, are changes.
  assert.throws(
    () =>
      parseBonAppetitMenu(closed + '<section class="site-panel site-panel--daypart"></section>', {
        school,
        date,
      }),
    /format changed/,
  )
  assert.throws(
    () => parseBonAppetitMenu(closed.replace('site-panel--cafenav', 'other'), { school, date }),
    /format changed/,
  )
})

test('uses Pacific Time and rejects impossible dates, unknown schools, and distant dates', async () => {
  assert.equal(campusDate(new Date(startTime), school.timezone), date)
  for (const value of ['2026-02-29', '2026-10-32', '', ['2026-10-11']])
    assert.equal(isValidDate(value), false)
  assert.equal(isValidDate('2028-02-29'), true)
  const service = createDiningService({
    now: () => new Date(startTime),
    fetchImpl: () => {
      throw new Error('Must not fetch')
    },
  })
  await assert.rejects(service.getDiningMenu('__proto__'), { statusCode: 404 })
  for (const value of ['bad-date', '2026-09-01', '2027-01-01'])
    await assert.rejects(service.getDiningMenu('pacific', value), { statusCode: 400 })
})

test('names published all in lower case get a capital first letter; others are kept', async () => {
  const lower = {
    rice: { ...items.rice, label: "general tso's chicken" },
    sandwich: { ...items.sandwich, label: 'iced latte w/ IPA' },
  }
  const service = createDiningService({
    now: () => new Date(startTime),
    fetchImpl: async () =>
      response(
        page(lower, [{ ...meal, stations: [{ ...meal.stations[0], label: 'the flatiron' }] }]),
      ),
  })
  const [station] = (await service.getDiningMenu('pacific')).meals[0].stations
  assert.equal(station.name, 'The flatiron')
  assert.deepEqual(
    station.items.map((item) => item.name),
    ["General tso's chicken", 'iced latte w/ IPA'],
  )
})

test('coalesces requests, caches menus, and fetches requested dates separately', async () => {
  let calls = 0
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  const service = createDiningService({
    now: () => new Date(startTime),
    fetchImpl: async (url) => {
      calls += 1
      assert.match(url, /\/2026-10-(11|12)\/$/)
      if (calls === 1) await gate
      return response()
    },
  })
  const first = service.getDiningMenu('pacific')
  const second = service.getDiningMenu('pacific')
  release()
  await Promise.all([first, second])
  await service.getDiningMenu('pacific')
  assert.equal(calls, 1)
  assert.equal((await service.getDiningMenu('pacific', '2026-10-12')).date, '2026-10-12')
  assert.equal(calls, 2)
})

test('marks stale menus on failure, waits before retry, and recovers after synchronous fetch errors', async () => {
  let clock = new Date(startTime)
  let failed = false
  let calls = 0
  const service = createDiningService({
    now: () => clock,
    fetchImpl: () => {
      calls += 1
      if (failed) throw new Error('Source offline')
      return Promise.resolve(response())
    },
  })
  const fresh = await service.getDiningMenu('pacific')
  clock = new Date(clock.getTime() + 6 * 60000)
  failed = true
  const stale = await service.getDiningMenu('pacific')
  assert.equal(stale.stale, true)
  assert.equal(stale.fetchedAt, fresh.fetchedAt)
  await service.getDiningMenu('pacific')
  assert.equal(calls, 2)
  clock = new Date(clock.getTime() + 2 * 60000)
  failed = false
  assert.equal((await service.getDiningMenu('pacific')).stale, false)
  assert.equal(calls, 3)
})

test('reports an upstream error without cache, and logs the reason without page contents', async () => {
  const logs = []
  const service = createDiningService({
    now: () => new Date(startTime),
    fetchImpl: async () => new Response('secret page body', { status: 404 }),
    log: (message) => logs.push(message),
  })
  await assert.rejects(service.getDiningMenu('pacific'), { statusCode: 502 })
  assert.equal(logs.length, 1)
  assert.match(logs[0], /Dining source failed: school=pacific date=2026-10-11 stale=false/)
  assert.match(logs[0], /\(404\)/)
  assert.equal(logs[0].includes('secret page body'), false)
})

test('logs empty published menus so broken scrapers are visible', async () => {
  const logs = []
  const service = createDiningService({
    now: () => new Date(startTime),
    fetchImpl: async () => response(page({}, [])),
    log: (message) => logs.push(message),
  })
  assert.deepEqual((await service.getDiningMenu('pacific')).meals, [])
  assert.deepEqual(logs, ['Dining menu empty: school=pacific date=2026-10-11'])
})

test('the menu cache keeps recently used dates (LRU), so cycling dates cannot evict them', async () => {
  const fetched = []
  const service = createDiningService({
    now: () => new Date(startTime),
    fetchImpl: async (url) => {
      fetched.push(url.match(/(\d{4}-\d{2}-\d{2})\/$/)[1])
      return response()
    },
    menuCacheSize: 3,
    log: () => {},
  })
  for (const day of ['2026-10-11', '2026-10-12', '2026-10-13'])
    await service.getDiningMenu('pacific', day)
  await service.getDiningMenu('pacific', '2026-10-11') // hit: now most recently used
  await service.getDiningMenu('pacific', '2026-10-14') // evicts 10-12, the least recently used
  fetched.length = 0
  await service.getDiningMenu('pacific', '2026-10-11')
  await service.getDiningMenu('pacific', '2026-10-13')
  await service.getDiningMenu('pacific', '2026-10-14')
  assert.deepEqual(fetched, [])
  await service.getDiningMenu('pacific', '2026-10-12')
  assert.deepEqual(fetched, ['2026-10-12'])
})

test('uses the requested UT date and scales each-based servings without inventing nutrients', () => {
  const feed = {
    days: {
      '10/11/2026': {
        locations: [
          {
            locationNum: '12',
            meals: [
              { mealName: 'Breakfast', recipes: [{ number: '12', name: 'Eggs', serv: '2' }] },
            ],
          },
        ],
      },
    },
    data_object: {
      recipes_data: {
        12: {
          portionUnit: 'each',
          nutrients: [
            { name: 'Prot', value: '6.3', unit: 'g' },
            { name: 'Carb', value: '', unit: 'g' },
          ],
        },
      },
    },
  }
  const school = DINING_SCHOOLS['ut-austin']
  assert.deepEqual(parseTexas(feed, school, '2026-10-12').meals, [])
  assert.deepEqual(parseTexas(feed, school, date).meals[0].stations[0].items[0].nutrition, [
    { id: 'servingSize', label: 'Serving Size', value: '2', unit: 'each' },
    { id: 'proteinContent', label: 'Protein', value: '12.6', unit: 'g' },
  ])
})

test('rejects UCLA fallback dates and cross-origin recipe links', () => {
  const page = `<select id="jump-to-date"><option value="${date}" selected>Sunday</option></select>
    <div class="meal-station" id="lunch-grill"><h2>Grill</h2><section class="recipe-card">
      <h3>Potatoes</h3><a class="recipe-detail-link" href="https://example.com/menu-item/?recipe=5">Details</a>
    </section></div>`
  const school = DINING_SCHOOLS.ucla
  assert.deepEqual(parseUcla(page, school, '2026-10-12', school.cafe.sourceUrl).meals, [])
  assert.equal(
    parseUcla(page, school, date, school.cafe.sourceUrl).meals[0].stations[0].items[0].detailUrl,
    null,
  )
})

test('routes list schools, forward dates, and reject repeated date parameters', async (t) => {
  const app = express()
  const calls = []
  app.use(
    '/api',
    createDiningRouter({
      loadMenu: async (...args) => {
        calls.push(args)
        return { date: args[1], meals: [] }
      },
      loadFood: async (...args) => ({ ids: args }),
    }),
  )
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) =>
    res.status(error.statusCode || 500).json({ message: error.message }),
  )
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}/api/dining`
  assert.deepEqual(
    (await (await fetch(`${base}/schools`)).json()).schools.map(({ id }) => id),
    Object.keys(DINING_SCHOOLS),
  )
  const result = await fetch(`${base}/pacific?date=${date}`)
  assert.equal(result.headers.get('cache-control'), 'no-store')
  assert.equal((await result.json()).date, date)
  assert.deepEqual(calls, [['pacific', date]])
  assert.equal((await fetch(`${base}/pacific?date=${date}&date=2026-10-12`)).status, 400)
  const foodUrl = `${base}/ucla/food?date=${date}&meal=lunch&station=0&item=5`
  assert.deepEqual((await (await fetch(foodUrl)).json()).ids, ['ucla', date, 'lunch', '0', '5'])
  assert.equal((await fetch(`${foodUrl}&item=6`)).status, 400)
})

// UC Davis (issues 7, 86, plan task Q13). The fixture is synthetic but mirrors the
// source page: one Sunday-Saturday week per page, empty days, colour zones as stations.
const davisPage = require('node:fs').readFileSync(
  require('node:path').join(__dirname, 'fixtures', 'davis-week.html'),
  'utf8',
)

test('UC Davis: reads a published day with zones, labels, allergens, nutrition and hours', () => {
  const school = DINING_SCHOOLS['uc-davis']
  const menu = parseDavis(davisPage, school, '2026-11-30')
  assert.equal(menu.date, '2026-11-30')
  assert.deepEqual(
    menu.meals.map((meal) => meal.name),
    ['Lunch'],
  )
  const [lunch] = menu.meals
  assert.deepEqual(
    lunch.stations.map((station) => station.name),
    ['Red Zone', 'Blue Zone'],
  )
  // Shown hours are when every listed zone is open: 11:30 AM to 2 PM.
  assert.equal(lunch.hours, '11:30 - 14:00')
  const burger = lunch.stations[0].items[0]
  assert.equal(burger.name, 'Test veggie burger')
  assert.deepEqual(burger.labels, ['Vegan', 'Contains Soy', 'Contains Wheat/Gluten'])
  assert.equal(burger.ingredients, 'test patty, bun')
  const calories = burger.nutrition.find((row) => row.id === 'calories')
  assert.equal(Number(calories.value), 420)
})

test('UC Davis: only days with a published menu are offered; empty days stay empty', () => {
  const school = DINING_SCHOOLS['uc-davis']
  const sunday = parseDavis(davisPage, school, '2026-11-29')
  assert.deepEqual(sunday.meals, [])
  assert.deepEqual(
    sunday.availableDates.map((option) => option.date),
    ['2026-11-30'],
  )
  // A date outside the published week is empty, not an error.
  assert.deepEqual(parseDavis(davisPage, school, '2026-12-07').meals, [])
  assert.throws(
    () => parseDavis(davisPage.replace(/Date Check/, 'Changed'), school, '2026-11-30'),
    /format changed/,
  )
})

test('school sites are asked with a User-Agent that links to the site (issue 82)', async () => {
  const agents = []
  const service = createDiningService({
    now: () => new Date(startTime),
    fetchImpl: async (url, options) => {
      agents.push(options.headers['User-Agent'])
      return response(page({}, []))
    },
    log: () => {},
  })
  await service.getDiningMenu('pacific')
  assert.ok(agents.length > 0)
  assert.ok(agents.every((agent) => agent === USER_AGENT))
  assert.match(
    USER_AGENT,
    /^CampusNutritionPlanner\/1\.0 \(\+https:\/\/campus-nutrition\.netlify\.app\)$/,
  )
})
