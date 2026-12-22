// Purdue, UC Berkeley, UMass Amherst and Princeton (docs/DATA_SOURCES.md).
// Fixtures are synthetic: they copy each source's structure, not its menus.
const assert = require('node:assert/strict')
const test = require('node:test')
const { DINING_SCHOOLS } = require('../src/data/diningSchools')
const { createDiningService } = require('../src/services/diningService')
const {
  parseBerkeley,
  parseBrown,
  parseBu,
  parseMaryland,
  parsePrinceton,
  parsePurdue,
  parsePurdueItem,
  parseUcsd,
  parseUcsdItem,
  parseUmass,
  publishedRow,
} = require('../src/services/openMenuSources')

const today = '2026-12-11'
const json = (value) =>
  new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } })
const xmlReply = (body) => new Response(body, { headers: { 'Content-Type': 'text/xml' } })
const htmlReply = (body) =>
  new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
const missing = () =>
  new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/html' } })
const row = (food, id) => food.nutrition.find((entry) => entry.id === id)
// 2026-12-11 08:00 UTC is still 2026-12-11 on every campus here.
const service = (fetchImpl) =>
  createDiningService({ now: () => new Date('2026-12-11T17:00:00Z'), fetchImpl, log: () => {} })

test('published nutrient names and units become the shared rows', () => {
  assert.deepEqual(publishedRow('Sodium (mg)', '85.14'), {
    id: 'sodium',
    label: 'Sodium',
    value: '85.1',
    unit: 'mg',
  })
  assert.equal(publishedRow('Total Fat', '16.4g (21% RDV)').value, '16.4')
  assert.equal(publishedRow('Calories', '253.3').value, '253')
  assert.equal(publishedRow('Total Lipid/Fat (g)', '12.88').id, 'fatContent')
  assert.equal(publishedRow('Calories (kcal)', '184.98').value, '185')
  assert.equal(publishedRow('Calories (kcal)', '184.98').unit, 'kcal')
  assert.equal(publishedRow('Protein (g)', '< 1').value, '< 1')
  // Not tracked here, or not a mass: left out instead of mislabelled.
  for (const [label, value] of [
    ['Water (g)', '10'],
    ['Carbon Footprint (kg CO2)', '0.4'],
    ['Calories from fat', '81'],
    ['Vitamin D(iu)', '40'],
    ['Protein', 'less than 1 gram'],
  ])
    assert.equal(publishedRow(label, value), null, label)
  assert.deepEqual(publishedRow('Serving Size', '1/2 Cup'), {
    id: 'servingSize',
    label: 'Serving Size',
    value: '1/2 Cup',
    unit: '',
  })
})

const purdueDay = {
  Location: 'Ford',
  Date: '12/11/2026',
  IsPublished: true,
  Meals: [
    {
      Name: 'Lunch',
      Status: 'Open',
      Hours: { StartTime: '11:00:00', EndTime: '14:00:00' },
      Stations: [
        {
          Name: 'Test Grill',
          Items: [
            {
              ID: 'a1',
              Name: 'Test bean bowl',
              IsVegetarian: true,
              NutritionReady: true,
              Allergens: [
                { Name: 'Soy', Value: true },
                { Name: 'Milk', Value: false },
                { Name: 'Vegan', Value: true },
              ],
            },
            { ID: 'a2', Name: 'Test roll', NutritionReady: false, Allergens: [] },
          ],
        },
        { Name: 'Empty station', Items: [] },
      ],
    },
    { Name: 'Dinner', Status: 'Closed', Stations: [] },
  ],
}

test('Purdue: meals, hours, labels and a detail link only where nutrition is ready', () => {
  const menu = parsePurdue(purdueDay, DINING_SCHOOLS.purdue, today, today)
  assert.deepEqual(
    menu.meals.map((meal) => [meal.name, meal.hours]),
    [['Lunch', '11:00 am - 2:00 pm']],
  )
  const [bowl, roll] = menu.meals[0].stations[0].items
  assert.deepEqual(bowl.labels, ['Vegetarian', 'Contains Soy', 'Vegan'])
  assert.equal(bowl.detailUrl, 'https://api.hfs.purdue.edu/menus/v2/items/a1')
  assert.equal(bowl.pageUrl, null)
  assert.equal(roll.detailUrl, null)
  assert.equal(menu.meals[0].stations.length, 1)
  assert.equal(menu.availableDates[0].date, today)
  assert.equal(menu.availableDates.length, 8)
  assert.throws(
    () => parsePurdue({ ...purdueDay, Date: '12/12/2026' }, DINING_SCHOOLS.purdue, today, today),
    /different menu date/,
  )
  assert.throws(() => parsePurdue('nope', DINING_SCHOOLS.purdue, today, today), /format changed/)
})

test('Purdue: a food opens with its published nutrition, through the JSON detail', async () => {
  const urls = []
  const dining = service(async (url, options) => {
    urls.push([url, options.headers.Accept])
    if (url.includes('/items/'))
      return json({
        ID: 'a1',
        Name: 'Test bean bowl',
        Ingredients: 'beans, rice',
        Allergens: [{ Name: 'Soy', Value: true }],
        Nutrition: [
          { Name: 'Serving Size', LabelValue: '1/2 Cup' },
          { Name: 'Calories', Value: 149.5, LabelValue: '150' },
          { Name: 'Total fat', Value: 9.1, LabelValue: '9g' },
          { Name: 'Protein', Value: 8.1, LabelValue: '8g' },
          { Name: 'Calcium', Value: 0 },
        ],
      })
    return json(purdueDay)
  })
  const food = await dining.getDiningFood('purdue', today, 'lunch', '0', 'a1')
  assert.deepEqual(urls, [
    ['https://api.hfs.purdue.edu/menus/v2/locations/Ford/2026-12-11', 'application/json'],
    ['https://api.hfs.purdue.edu/menus/v2/items/a1', 'application/json'],
  ])
  assert.equal(food.ingredients, 'beans, rice')
  assert.equal(row(food, 'calories').value, '150')
  assert.equal(row(food, 'proteinContent').value, '8')
  assert.equal(row(food, 'servingSize').value, '1/2 Cup')
  assert.throws(() => parsePurdueItem({}), /format changed/)
})

const berkeleyDay = (servedate = '20261211') => `<EatecExchange>
  <menu servedate="${servedate}" location="Test Hall" mealperiodname="Fall - Breakfast" mealstarttime="07:00" mealendtime="10:00">
    <nutrients>Calories (kcal)|Total Lipid/Fat (g)|Sodium (mg)|Protein (g)|Water (g)|</nutrients>
    <recipes>
      <recipe id="11" category="Center Plate" shortName="Test eggs" servingSize="3.9" servingSizeUnit="oz" approvedNutrition="Yes" nutrients="184.98|12.88|405.61|13.92|50|">
        <allergens><allergen id="Egg">Yes</allergen><allergen id="Milk">No</allergen></allergens>
        <dietaryChoices><dietaryChoice id="Vegetarian Option">Yes</dietaryChoice><dietaryChoice id="Vegan Option">No</dietaryChoice></dietaryChoices>
        <ingredients><![CDATA[ Eggs (Whole Eggs);Salt; ]]></ingredients>
      </recipe>
      <recipe id="12" category="Bakery" shortName="Test muffin" servingSize="1" servingSizeUnit="each" approvedNutrition="No" nutrients="300|10|200|4|20|">
        <dietaryChoices><dietaryChoice id="Halal">Yes</dietaryChoice></dietaryChoices>
      </recipe>
    </recipes>
  </menu>
  <menu servedate="${servedate}" location="Test Hall" mealperiodname="Fall - Dinner" mealstarttime="16:30" mealendtime="21:00">
    <nutrients>Calories (kcal)|</nutrients>
    <recipes><recipe id="21" category="Grill" shortName="Test tofu" servingSize="4" servingSizeUnit="oz" approvedNutrition="Yes" nutrients="150|">
      <dietaryChoices><dietaryChoice id="Vegan Option">Yes</dietaryChoice></dietaryChoices>
    </recipe></recipes>
  </menu>
</EatecExchange>`

test('UC Berkeley: meal periods, hours, stations, labels and approved nutrition', () => {
  const menu = parseBerkeley(berkeleyDay(), DINING_SCHOOLS['uc-berkeley'], today, today)
  assert.deepEqual(
    menu.meals.map((meal) => [meal.name, meal.hours]),
    [
      ['Breakfast', '7:00 am - 10:00 am'],
      ['Dinner', '4:30 pm - 9:00 pm'],
    ],
  )
  const [plate, bakery] = menu.meals[0].stations
  assert.deepEqual([plate.name, bakery.name], ['Center Plate', 'Bakery'])
  const eggs = plate.items[0]
  assert.deepEqual(eggs.labels, ['Contains Egg', 'Vegetarian'])
  assert.equal(eggs.ingredients, 'Eggs (Whole Eggs), Salt')
  assert.equal(row(eggs, 'calories').value, '185')
  assert.equal(row(eggs, 'fatContent').value, '12.9')
  assert.equal(row(eggs, 'sodium').unit, 'mg')
  assert.equal(row(eggs, 'servingSize').value, '3.9')
  assert.equal(
    eggs.nutrition.some((entry) => /water/i.test(entry.label)),
    false,
  )
  // Nutrition the school has not approved is not shown; the serving is.
  assert.deepEqual(
    bakery.items[0].nutrition.map((entry) => entry.id),
    ['servingSize'],
  )
  assert.deepEqual(bakery.items[0].labels, ['Halal'])
  assert.deepEqual(menu.meals[1].stations[0].items[0].labels, ['Vegan'])
  // Another day's file is not this day's menu.
  assert.deepEqual(
    parseBerkeley(berkeleyDay('20261212'), DINING_SCHOOLS['uc-berkeley'], today, today).meals,
    [],
  )
  assert.throws(
    () => parseBerkeley('<html></html>', DINING_SCHOOLS['uc-berkeley'], today, today),
    /format changed/,
  )
})

test('UC Berkeley: a day without a file is an empty menu, not an error', async () => {
  const urls = []
  const dining = service(async (url) => {
    urls.push(url)
    return url.endsWith('_20261211.xml') ? xmlReply(berkeleyDay()) : missing()
  })
  assert.equal((await dining.getDiningMenu('uc-berkeley')).meals.length, 2)
  const later = await dining.getDiningMenu('uc-berkeley', '2026-12-16')
  assert.deepEqual(later.meals, [])
  assert.equal(later.availableDates.length, 7)
  assert.deepEqual(urls, [
    'https://dining.berkeley.edu/wp-content/uploads/menus-exportimport/Crossroads_20261211.xml',
    'https://dining.berkeley.edu/wp-content/uploads/menus-exportimport/Crossroads_20261216.xml',
  ])
})

const umassDish = (attributes) =>
  `<li class="lightbox-nutrition"><a ${Object.entries(attributes)
    .map(([name, value]) => `data-${name}="${value}"`)
    .join(' ')} href="#inline">${attributes['dish-name']}</a></li>`
const umassDay = {
  breakfast: {
    'Test  Entrees': `<h2 class='menu_category_name'>Test Entrees</h2></ul>${umassDish({
      'dish-name': 'Test black beans',
      'serving-size': '3 OZ',
      calories: '72',
      'total-fat': '0g',
      sodium: '85.1mg',
      'total-carb': '13.1g',
      protein: '4.6g',
      'ingredient-list': 'black beans, water',
      allergens: 'Corn  , Soy',
      'clean-diet-str': 'Halal, Plant Based, Halal, 4',
    })}${umassDish({ 'dish-name': 'Test toast', calories: '90', 'clean-diet-str': 'None' })}`,
  },
  grabngo: { Snacks: umassDish({ 'dish-name': 'Test apple', calories: '80' }) },
  'late night': {},
}

test('UMass Amherst: meals, diets as published, allergens and nutrition', async () => {
  const menu = parseUmass(umassDay, DINING_SCHOOLS['umass-amherst'], today, today)
  assert.deepEqual(
    menu.meals.map((meal) => meal.name),
    ['Breakfast', "Grab 'n' Go"],
  )
  const [beans, toast] = menu.meals[0].stations[0].items
  assert.equal(menu.meals[0].stations[0].name, 'Test Entrees')
  // "Plant Based" stays the school's own words; it is not relabelled as Vegan.
  assert.deepEqual(beans.labels, ['Halal', 'Plant Based', 'Contains Corn', 'Contains Soy'])
  assert.equal(beans.ingredients, 'black beans, water')
  assert.equal(row(beans, 'calories').value, '72')
  assert.equal(row(beans, 'carbohydrateContent').value, '13.1')
  assert.equal(row(beans, 'servingSize').unit, 'oz')
  assert.deepEqual(toast.labels, [])
  assert.equal(menu.availableDates.length, 14)
  assert.throws(
    () => parseUmass([], DINING_SCHOOLS['umass-amherst'], today, today),
    /format changed/,
  )

  let asked
  await service(async (url) => {
    asked = url
    return json(umassDay)
  }).getDiningMenu('umass-amherst', '2026-12-12')
  assert.equal(asked, 'https://www.umassdining.com/foodpro-menu-ajax?tid=1&date=12%2F12%2F2026')
})

const princetonFact = (facts) =>
  `<div class="nutritionFact">${facts.map(([label, value]) => `<strong>${label}:</strong>&nbsp;${value}<br/>`).join('')}</div>`
const princetonPage = (heading = 'Friday, December 11') => `<html><body>
  <ul><li><a class='menuDates' href='menuDetails.asp?myaction=read&dtdate=12%2F11%2F2026&locationNum=08'>Friday</a></li>
  <li><a class='menuDates' href='menuDetails.asp?myaction=read&dtdate=12%2F12%2F2026&locationNum=08'>Saturday</a></li></ul>
  <div id="menuInfoHeader">Showing the menu for ${heading}. Click an item name to see or hide nutritional information.</div>
  <div class="card mealCard"><div class="card-header">Lunch <div class="float-end"><a href="#">Nutrition</a></div></div>
    <div class="card-body"><div class="accordion">
      <div class="mealStation">Test Entree</div>
      <div class="accordion-item"><h2><button><div class="btn-text" data-recipeid="501"><span class="title">Test French toast</span></div></button></h2>
        <div class="accordion-body">${princetonFact([
          ['Serving Size', '1 slice'],
          ['Calories', '232'],
          ['Total Fat', '4.9g (6% RDV)'],
          ['&nbsp;&nbsp;Saturated Fat', '1.7g (8% RDV)'],
          ['Protein', '7.4g (13% RDV)'],
          ['Ingredients', 'Bread, Milk, Eggs'],
          ['Allergens', 'Milk, Eggs, Ingredients include alcohol'],
        ])}</div></div>
      <div class="mealStation">Test Soup</div>
      <div class="accordion-item"><h2><button><div class="btn-text" data-recipeid="502"><span class="title">Test soup</span></div></button></h2>
        <div class="accordion-body">${princetonFact([['Calories', '90']])}</div></div>
    </div></div></div>
</body></html>`

test('Princeton: stations in order, nutrition, ingredients, allergens and dates', () => {
  const school = DINING_SCHOOLS.princeton
  const menu = parsePrinceton(princetonPage(), school, today, 'https://menus.princeton.edu/x')
  assert.deepEqual(
    menu.availableDates.map((option) => option.date),
    ['2026-12-11', '2026-12-12'],
  )
  assert.equal(menu.meals[0].name, 'Lunch')
  assert.deepEqual(
    menu.meals[0].stations.map((station) => station.name),
    ['Test Entree', 'Test Soup'],
  )
  const toast = menu.meals[0].stations[0].items[0]
  assert.equal(toast.id, '501')
  assert.equal(toast.ingredients, 'Bread, Milk, Eggs')
  assert.deepEqual(toast.labels, ['Contains Milk', 'Contains Eggs', 'Ingredients include alcohol'])
  assert.equal(row(toast, 'servingSize').value, '1')
  assert.equal(row(toast, 'servingSize').unit, 'slice')
  assert.equal(row(toast, 'fatContent').value, '4.9')
  assert.equal(row(toast, 'saturatedFat').value, '1.7')
  // A page for another day is not shown as this day's menu.
  assert.deepEqual(
    parsePrinceton(princetonPage('Saturday, December 12'), school, today, 'https://x/').meals,
    [],
  )
  assert.throws(
    () => parsePrinceton('<html></html>', school, today, 'https://x/'),
    /format changed/,
  )
})

test('Princeton: the request names the hall and the date', async () => {
  let asked
  await service(async (url) => {
    asked = new URL(url)
    return htmlReply(princetonPage())
  }).getDiningMenu('princeton')
  assert.equal(
    asked.origin + asked.pathname,
    'https://menus.princeton.edu/dining/_Foodpro/online-menu/menuDetails.asp',
  )
  assert.equal(asked.searchParams.get('dtdate'), '12/11/2026')
  assert.equal(asked.searchParams.get('locationNum'), '08')
  assert.equal(asked.searchParams.get('locationName'), 'Whitman College & Butler College')
})

test('every school has a time zone, a dining hall and a known source', () => {
  const sources = new Set([
    'purdue',
    'berkeley',
    'umass',
    'princeton',
    'maryland',
    'ucsd',
    'bu',
    'brown',
  ])
  for (const school of Object.values(DINING_SCHOOLS)) {
    assert.doesNotThrow(() => new Intl.DateTimeFormat('en-US', { timeZone: school.timezone }))
    assert.match(school.cafe.sourceUrl, /^https:\/\//)
    assert.ok(school.cafe.name)
    if (school.source) assert.ok(sources.has(school.source.type), school.id)
    for (const alias of school.aliases) assert.equal(alias, alias.toLowerCase(), school.id)
  }
})

const marylandRow = (href, name, icons) =>
  `<div class="row menu-item-row"><div class="col-md-8"><a class='menu-item-name' href='${href}'>${name}</a></div><div class="col-md-4">${icons
    .map((alt) => `<img class='nutri-icon' src="/x.gif" alt="${alt}">`)
    .join('')}</div></div>`
const marylandPage = `<html><body><select id="location-select-menu" name="locationNum"><option value='19'>Hall</option></select>
  <ul class="nav"><li><a class="nav-link active" href="#pane-1">Breakfast</a></li><li><a class="nav-link" href="#pane-2">Lunch</a></li></ul>
  <div class="tab-content">
    <div class="tab-pane" id="pane-1"><div class="card"><div class="card-body"><h3 class="card-title"> Test Grill</h3>
      ${marylandRow('label.aspx?RecNumAndPort=100001*1', 'Test oatmeal', ['vegan', 'vegetarian', 'HalalFriendly', 'Contains pea_protein'])}
      ${marylandRow('https://elsewhere.example/label.aspx?RecNumAndPort=9', 'Test toast', ['Contains gluten'])}
    </div></div></div>
    <div class="tab-pane" id="pane-2"></div>
  </div></body></html>`

test('Maryland: tabs become meals; icons become labels; only same-site label links', async () => {
  const school = DINING_SCHOOLS.maryland
  const url = 'https://nutrition.umd.edu/?locationNum=19&dtdate=12%2F11%2F2026'
  const menu = parseMaryland(marylandPage, school, today, url, today)
  assert.deepEqual(
    menu.meals.map((meal) => meal.name),
    ['Breakfast'],
  )
  const [oatmeal, toast] = menu.meals[0].stations[0].items
  assert.equal(menu.meals[0].stations[0].name, 'Test Grill')
  assert.deepEqual(oatmeal.labels, ['Vegan', 'Vegetarian', 'Halal', 'Contains Pea protein'])
  assert.equal(oatmeal.id, '100001*1')
  assert.equal(oatmeal.detailUrl, 'https://nutrition.umd.edu/label.aspx?RecNumAndPort=100001*1')
  assert.equal(toast.detailUrl, null)
  assert.deepEqual(toast.labels, ['Contains Gluten'])
  assert.throws(() => parseMaryland('<html></html>', school, today, url, today), /format changed/)
  // A tab whose href is not a plain pane id is never used as a selector.
  const odd = marylandPage.replace(/href="#pane-[^"]*"/, 'href="#pane-1, body"')
  assert.deepEqual(parseMaryland(odd, school, today, url, today).meals, [])

  const asked = []
  const dining = service(async (requested) => {
    asked.push(requested)
    if (requested.includes('label.aspx'))
      return htmlReply(
        '<div class="nutfactsheader">Nutrition Facts</div><div class="nutfactsservsize">1 cup</div>' +
          '<span class="nutfactstopnutrient">Calories 150kcal</span><span class="nutfactstopnutrient">Protein 5g</span>' +
          '<span class="labelingredientsvalue">oats, water</span>',
      )
    return htmlReply(marylandPage)
  })
  const food = await dining.getDiningFood('maryland', today, 'breakfast', '0', '100001*1')
  assert.equal(asked[0], 'https://nutrition.umd.edu/?locationNum=19&dtdate=12%2F11%2F2026')
  assert.equal(row(food, 'calories').value, '150')
  assert.equal(row(food, 'proteinContent').value, '5')
  assert.equal(food.ingredients, 'oats, water')
})

const ucsdRow = (id, name, calories, icons = []) =>
  `<div class="menU-item-row row"><div><a class="sublocsitem" href="/dining/apps/diningservices/Nutrition/Nutritionfacts2?id=${id}&recId=9${id}">${name}</a></div>
   <div class="proI"><span>Test description</span></div>
   <div>${icons.map((title) => `<img src='x.png' title='${title}' alt='Legend'/>`).join('')}<span class="cals">${calories} Cals</span></div>
   <div><span class="item-price"> $4.00 </span></div></div>`
const ucsdPage = (firstDay = 'Friday, December 11, 2026') => `<html><body>
  <a class="dropB" href="../Restaurants/Venue_V3?locId=2&locDetID=37&dayNum=0" data-value="0">${firstDay}</a>
  <a class="dropB" href="../Restaurants/Venue_V3?locId=2&locDetID=37&dayNum=1" data-value="1">Saturday, December 12, 2026</a>
  <div id="Late_Night" class="meal-category">
    <div class="menu-category-section"><div class="accordion-header"><h3> Test Grill</h3></div>
      <div class="panel-heading"><h4><a class="sublocs" href="#">A La Carte</a></h4></div>
      <div class="d-none d-lg-block">${ucsdRow(1, 'Test fries', 313, ['Vegan', 'Contains TreeNuts', 'Sustainability'])}</div>
      <div class="d-lg-none">${ucsdRow(1, 'Test fries', 313)}</div>
    </div>
  </div></body></html>`

test('UC San Diego: meals, stations, sub-stations, calories, prices and labels for the listed day', () => {
  const school = DINING_SCHOOLS['uc-san-diego']
  const url =
    'https://hdh-web.ucsd.edu/dining/apps/diningservices/Restaurants/Venue_V3?locId=2&locDetID=37&dayNum=0'
  const menu = parseUcsd(ucsdPage(), school, today, url, 0)
  assert.deepEqual(
    menu.availableDates.map((option) => option.date),
    ['2026-12-11', '2026-12-12'],
  )
  assert.equal(menu.meals[0].name, 'Late Night')
  const [station] = menu.meals[0].stations
  assert.equal(station.name, 'Test Grill')
  // The small-screen copy of the list is not counted twice.
  assert.equal(station.items.length, 1)
  const [fries] = station.items
  assert.equal(fries.id, '1-91')
  assert.equal(fries.subStation, 'A La Carte')
  assert.equal(fries.price, '$4.00')
  assert.deepEqual(fries.labels, ['Vegan', 'Contains Tree Nuts'])
  assert.equal(row(fries, 'calories').value, '313')
  assert.match(
    fries.detailUrl,
    /^https:\/\/hdh-web\.ucsd\.edu\/dining\/apps\/diningservices\/Nutrition\/Nutritionfacts2\?/,
  )
  // Day 0 on the page is another date: not shown as this day's menu.
  assert.deepEqual(
    parseUcsd(ucsdPage('Thursday, December 10, 2026'), school, today, url, 0).meals,
    [],
  )
  assert.throws(() => parseUcsd('<html></html>', school, today, url, 0), /format changed/)
})

test('UC San Diego: the day number comes from the date; days the site does not offer are empty', async () => {
  const asked = []
  const dining = service(async (url) => {
    asked.push(new URL(url).searchParams.get('dayNum'))
    return htmlReply(ucsdPage())
  })
  assert.equal((await dining.getDiningMenu('uc-san-diego', '2026-12-12')).date, '2026-12-12')
  assert.deepEqual((await dining.getDiningMenu('uc-san-diego', '2026-12-20')).meals, [])
  assert.deepEqual((await dining.getDiningMenu('uc-san-diego', '2026-12-10')).meals, [])
  assert.deepEqual(asked, ['1'])
})

test('UC San Diego: a food opens with serving, nutrition and ingredients', () => {
  const food = parseUcsdItem(`<h1>Test fries</h1><p>Serving Size 1.1 oz</p>
    <table summary="Amount per serving"><tr><th>Calories</th><td>313</td></tr><tr><th>Calories from Fat</th><td>235</td></tr></table>
    <table summary="Nutrition Values per serving size"><tr><td>Total Fat&nbsp;26.1 g</td><td>34%</td><td>Tot. Carb. 0.0 g</td><td>0%</td></tr>
    <tr><td>Sat. Fat 10.5 g</td><td>52%</td><td>Protein 20.9 g</td><td>42%</td></tr><tr><td>Sodium 1280.4 mg</td><td>56%</td><td>&nbsp;</td><td>&nbsp;</td></tr></table>
    <h2>Ingredients</h2><p>Potatoes, oil</p>`)
  assert.equal(food.ingredients, 'Potatoes, oil')
  assert.deepEqual(
    food.nutrition.map((entry) => [entry.id, entry.value, entry.unit]),
    [
      ['servingSize', '1.1', 'oz'],
      ['calories', '313', 'kcal'],
      ['fatContent', '26.1', 'g'],
      ['carbohydrateContent', '0', 'g'],
      ['saturatedFat', '10.5', 'g'],
      ['proteinContent', '20.9', 'g'],
      ['sodium', '1280.4', 'mg'],
    ],
  )
  assert.throws(() => parseUcsdItem('<html></html>'), /format changed/)
})

const buDish = (title, station, diets, allergens, calories) => `<li class="menu-item">
  <div class="menu-item-wrapper"><h4 class="menu-item-title">${title}</h4>
    <span class="menu-station">at the <strong class="js-sortby-station">${station}</strong>
      <ul class="menu-item-dietary-restriction">${diets.map(([cls, name]) => `<li class="${cls}">${name}</li>`).join('')}</ul></span>
    <p class="menu-description"> Test description </p></div>
  <section class="nutrition-facts"><h4 class="nutrition-serving-size">Serving size 1/2 cup</h4>
    <table class="nutrition-label"><tr><td class="nutrition-label-nutrient">Calories</td><td class="nutrition-label-amount">${calories}</td></tr>
      <tr><td class="nutrition-label-nutrient">Protein</td><td class="nutrition-label-amount">12g</td></tr></table>
    <aside class="nutrition-facts-ingredients"><strong>Ingredients:</strong> eggs, salt</aside>
    <ul class="menu-item-dietary-restriction"><li class="vegetarian">Vegetarian</li></ul>
    <ul class="nutrition-facts-allergens">${allergens.map((name) => `<li>${name}</li>`).join('')}</ul></section></li>`
const buPage = (day = today) => `<ol class="js-menu-bydate" data-menudate="${day}">
  <li id="${day}-breakfast" class="menu-meal-period"><h4 class="menu-meal-period-title"><span>Breakfast</span><span class="js-meal-period-times"> 7:00 AM - 11:00 AM </span></h4>
    <ol class="menu-dishes">${buDish(
      'Test eggs',
      'Grill',
      [
        ['vegetarian', 'Vegetarian'],
        ['cool-food', 'Cool Food'],
      ],
      ['Egg'],
      140,
    )}
      ${buDish('Test toast', 'Bakery', [], [], 90)}${buDish('Test hash', 'Grill', [['vegan', 'Vegan']], [], 160)}</ol></li></ol>`

test('Boston University: the day asked for, stations grouped, labels and full nutrition', () => {
  const school = DINING_SCHOOLS['boston-university']
  const url = 'https://www.bu.edu/dining/location/warren/?menu_day=2026-12-11'
  const menu = parseBu(buPage(), school, today, url, today)
  const [breakfast] = menu.meals
  assert.deepEqual([breakfast.name, breakfast.hours], ['Breakfast', '7:00 AM - 11:00 AM'])
  assert.deepEqual(
    breakfast.stations.map((station) => [station.name, station.items.length]),
    [
      ['Grill', 2],
      ['Bakery', 1],
    ],
  )
  const eggs = breakfast.stations[0].items[0]
  assert.deepEqual(eggs.labels, ['Vegetarian', 'Contains Egg'])
  assert.equal(eggs.ingredients, 'eggs, salt')
  assert.equal(row(eggs, 'servingSize').value, '1/2 cup')
  assert.equal(row(eggs, 'calories').value, '140')
  assert.equal(row(eggs, 'proteinContent').value, '12')
  // A page for another day is not this day's menu.
  assert.deepEqual(parseBu(buPage('2026-12-12'), school, today, url, today).meals, [])
  // Between terms the page says so instead: an empty day, not an error.
  const closed = '<ol><li><aside class="menu-warning">Menu not available.</aside></li></ol>'
  assert.deepEqual(parseBu(closed, school, today, url, today).meals, [])
  assert.throws(() => parseBu('<html></html>', school, today, url, today), /format changed/)
})

test('a host that asks for a pause gets one; a request that would wait too long fails', async () => {
  let clock = Date.parse('2026-12-11T17:00:00Z')
  const asked = []
  const waits = []
  const dining = createDiningService({
    now: () => new Date(clock),
    log: () => {},
    sleep: async (ms) => {
      waits.push(ms)
      clock += ms
    },
    fetchImpl: async (url) => {
      asked.push(new URL(url).searchParams.get('menu_day'))
      return htmlReply(buPage(new URL(url).searchParams.get('menu_day')))
    },
  })
  await dining.getDiningMenu('boston-university', '2026-12-11')
  clock += 10000
  // 5 s left of the 15 s pause: this one waits.
  await dining.getDiningMenu('boston-university', '2026-12-12')
  assert.deepEqual(waits, [5000])
  // The next turn is 15 s away, longer than a student should wait: no request.
  await assert.rejects(dining.getDiningMenu('boston-university', '2026-12-13'), { statusCode: 502 })
  assert.deepEqual(asked, ['2026-12-11', '2026-12-12'])
  // Other schools are not slowed down.
  await service(async () => htmlReply(princetonPage())).getDiningMenu('princeton')
})

test('vitamin D in micrograms is a Vitamin D row however the unit is written', () => {
  for (const amount of ['1.78µg', '1.78 mcg']) {
    assert.deepEqual(publishedRow('Vitamin D', amount), {
      id: 'vitaminD',
      label: 'Vitamin D',
      value: '1.8',
      unit: 'mcg',
    })
  }
  assert.equal(publishedRow('Vitamin D', '40 IU'), null)
})

const brownFood = (itemId, name, icons, allergens, itemType = 'recipe') => ({
  itemId,
  item: name,
  icons,
  allergens,
  description: '',
  itemType,
})
const brownMeal = (meal, day, start, end, items) => ({
  name: `Test ${meal}`,
  meal,
  menu: {
    date: day,
    hours: { start: `${day}T${start}:00-05:00`, end: `${day}T${end}:00-05:00` },
    stations: [
      { stationId: 7, name: 'Test Grill', items },
      { stationId: 8, name: 'Empty', items: [] },
    ],
  },
})
const brownFeed = [
  { name: 'Other Hall', locationId: 'OTH', meals: {} },
  {
    name: 'Test Refectory',
    locationId: 'SHRP',
    meals: {
      '2026-12-12': [
        brownMeal('Lunch', '2026-12-12', '11:00', '16:00', [brownFood(2, 'Test soup', [], [])]),
      ],
      '2026-12-10': [],
      [today]: [
        brownMeal('Breakfast', today, '07:30', '11:00', [
          brownFood(1, 'Test tofu scramble', ['HL', 'VGN', 'SO'], ['SOY', 'TREE NUTS']),
          brownFood(5, 'Test tortilla', [], ['WHEAT/GLUTEN'], 'ingredient'),
        ]),
      ],
    },
  },
]

test('Brown: one hall from the feed, hours, icon and allergen labels, dates from today', () => {
  const school = DINING_SCHOOLS.brown
  const menu = parseBrown(brownFeed, school, today, today)
  assert.deepEqual(
    menu.availableDates.map((option) => option.date),
    [today, '2026-12-12'],
  )
  const [breakfast] = menu.meals
  assert.deepEqual([breakfast.name, breakfast.hours], ['Breakfast', '7:30 am - 11:00 am'])
  // The empty station is left out.
  assert.deepEqual(
    breakfast.stations.map((station) => station.name),
    ['Test Grill'],
  )
  const [tofu, tortilla] = breakfast.stations[0].items
  assert.deepEqual(tofu.labels, [
    'Halal',
    'Vegan',
    'Prepared in shared oil',
    'Contains Soy',
    'Contains Tree Nuts',
  ])
  assert.deepEqual(tortilla.labels, ['Contains Wheat/Gluten'])
  assert.equal(
    tortilla.detailUrl,
    'https://menus.dining.brown.edu/api/get_nutrition?id=5&type=ingredient',
  )
  // People are sent to Brown's page for the food, not the JSON the server reads.
  assert.equal(tortilla.pageUrl, 'https://menus.dining.brown.edu/nutrition/5?type=ingredient')
  assert.deepEqual(parseBrown(brownFeed, school, '2026-12-13', today).meals, [])
  assert.throws(() => parseBrown({}, school, today, today), /format changed/)
  assert.throws(() => parseBrown(brownFeed.slice(0, 1), school, today, today), /format changed/)
})

test('Brown: a food opens with per-serving nutrition and plain ingredients', async () => {
  const urls = []
  const dining = service(async (url) => {
    urls.push(url)
    if (url.includes('get_nutrition'))
      return json({
        name: 'Test tofu scramble',
        icons: ['VGN'],
        allergens: ['SOY'],
        ingredients: 'Tofu <strong>(SOY)</strong>, Salt',
        itemPortionSize: 4,
        itemPortionSizeUnit: 'oz',
        baseValues: { calories: { amount: 100 } },
        portionValues: {
          calories: { amount: 113.4 },
          protein: { amount: '9.5g', percent: 19 },
          sodium: { amount: '210mg', percent: 9 },
          vitaminD: { amount: '1.2µg', percent: 6 },
          water: { amount: '80g' },
        },
      })
    return json(brownFeed)
  })
  const food = await dining.getDiningFood('brown', today, 'breakfast', '7', 'recipe-1')
  assert.deepEqual(urls, [
    'https://esb-level1.brown.edu/services/oit/sys/brown-dining/v1/menus',
    'https://menus.dining.brown.edu/api/get_nutrition?id=1&type=recipe',
  ])
  assert.equal(food.ingredients, 'Tofu (SOY), Salt')
  assert.equal(row(food, 'servingSize').value, '4')
  assert.equal(row(food, 'calories').value, '113')
  assert.equal(row(food, 'proteinContent').value, '9.5')
  assert.deepEqual([row(food, 'vitaminD').value, row(food, 'vitaminD').unit], ['1.2', 'mcg']) // Another day comes from the same download.
  await dining.getDiningMenu('brown', '2026-12-12')
  assert.equal(urls.filter((url) => url.includes('brown-dining')).length, 1)
})
