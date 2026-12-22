// Menu sources that publish structured data: Purdue's menu API, UC Berkeley's
// daily XML exports, the menu feeds of UMass Amherst and Brown, the menu pages
// of UC San Diego and Boston University, and the FoodPro pages of Princeton and
// Maryland.
// Each was checked before it was added (docs/DATA_SOURCES.md): robots.txt allows
// the paths used, and none needs a key or a browser.
const { load } = require('cheerio')
const {
  item,
  menu,
  period,
  nutritionRow,
  nutritionRows,
  text,
  isoDate,
  sourceDate,
  safeDetailLink,
} = require('./campusMenuSources')

// Published nutrient names, lower case and without a unit, mapped to the names
// nutritionRow knows. Anything else (water, ash, carbon footprint, "calories
// from fat") is left out: it is not nutrition a student tracks here.
const NUTRIENT_NAMES = {
  'serving size': 'serving size',
  calories: 'calories',
  'total fat': 'total fat',
  'total lipid/fat': 'total fat',
  fat: 'total fat',
  'saturated fat': 'fat-s',
  'saturated fatty acid': 'fat-s',
  'sat. fat': 'fat-s',
  'trans fat': 'tfa',
  cholesterol: 'chol',
  sodium: 'sod',
  carbohydrate: 'total carbohydrate',
  carbohydrates: 'total carbohydrate',
  'total carbohydrate': 'total carbohydrate',
  'total carbohydrates': 'total carbohydrate',
  'tot. carb.': 'total carbohydrate',
  'dietary fiber': 'fiber',
  'total dietary fiber': 'fiber',
  sugar: 'sugar',
  sugars: 'sugar',
  'total sugars': 'sugar',
  'added sugar': 'sugadd',
  'added sugars': 'sugadd',
  protein: 'protein',
  calcium: 'calc',
  potassium: 'potas',
  iron: 'Iron',
  'vitamin c': 'Vitamin C',
  'vitamin d': 'd-mcg',
}

/**
 * One published nutrient as a row, or null. Accepts "Sodium (mg)" + "85.1",
 * "Total Fat" + "16.4g (21% RDV)" or "Calories" + 193. Calories are whole
 * numbers and the rest keep one decimal place, as nutrition labels show them.
 */
function publishedRow(label, amount) {
  const [, rawName, labelUnit = ''] = text(label).match(/^(.*?)\s*(?:\(([^)]*)\))?:?$/) ?? []
  const name = NUTRIENT_NAMES[text(rawName).toLowerCase()]
  if (!name) return null
  const value = text(amount).replace(/\s*\(.*\)$/, '')
  const match = value.match(/^([<>]?\s*)(\d+(?:\.\d+)?)\s*([a-zµ]*)$/i)
  if (!match)
    // "1/2 cup" or "Each": keep the published words rather than misread a number.
    return name === 'serving size' && value
      ? { id: 'servingSize', label: 'Serving Size', value, unit: '' }
      : null
  const [, sign, number, unit] = match
  const unitText = unit || (labelUnit.toLowerCase() === 'kcal' ? '' : labelUnit)
  // Vitamin D in IU is not a mass; keep it out rather than mislabel it as mcg.
  if (name === 'd-mcg' && !/^(mcg|µg)$/i.test(unitText)) return null
  // Calories are whole numbers on a nutrition label; the rest keep one decimal.
  const places = name === 'calories' ? 1 : 10
  const rounded = String(Math.round(Number(number) * places) / places)
  return nutritionRow(name, `${sign}${rounded} ${unitText}`.trim())
}

/** Dates from today for the next `count` days, for sources that take any date. */
function nextDays(today, count) {
  const start = Date.parse(`${today}T12:00:00Z`)
  return Array.from({ length: count }, (_, index) =>
    new Date(start + index * 86400000).toISOString().slice(0, 10),
  )
}

/** "07:00" or "16:30:00" as "7:00 am" or "4:30 pm", the way Bon Appétit shows hours. */
function clockTime(value) {
  const [, hours, minutes] = String(value ?? '').match(/^(\d{1,2}):(\d{2})/) ?? []
  if (!hours || Number(hours) > 23 || Number(minutes) > 59) return ''
  const hour = Number(hours) % 12 || 12
  return `${hour}:${minutes} ${Number(hours) < 12 ? 'am' : 'pm'}`
}
const hoursText = (start, end) =>
  clockTime(start) && clockTime(end) ? `${clockTime(start)} - ${clockTime(end)}` : ''
const contains = (name) => `Contains ${text(name)}`

// ---------------------------------------------------------------- Purdue ----

const PURDUE_API = 'https://api.hfs.purdue.edu/menus/v2/'

function purdueLabels(food) {
  const labels = []
  if (food.IsVegetarian) labels.push('Vegetarian')
  for (const { Name, Value } of Array.isArray(food.Allergens) ? food.Allergens : []) {
    if (Value !== true || !text(Name)) continue
    labels.push(['Vegetarian', 'Vegan'].includes(text(Name)) ? text(Name) : contains(Name))
  }
  return [...new Set(labels)]
}

function parsePurdue(data, school, date, today) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.Meals ?? []))
    throw new Error('Purdue menu format changed')
  // The API answers with MM/DD/YYYY.
  if (data.Date && (isoDate(data.Date) ?? String(data.Date).slice(0, 10)) !== date)
    throw new Error('Purdue returned a different menu date')
  const meals = (data.Meals ?? []).map((meal) => {
    const stations = (Array.isArray(meal.Stations) ? meal.Stations : []).map((station, index) => ({
      id: String(index),
      name: text(station.Name),
      items: (Array.isArray(station.Items) ? station.Items : [])
        .filter((food) => text(food.ID) && text(food.Name))
        .map((food) =>
          item(text(food.ID), text(food.Name), {
            labels: purdueLabels(food),
            detailUrl: food.NutritionReady
              ? `${PURDUE_API}items/${encodeURIComponent(text(food.ID))}`
              : null,
            // The API answers in JSON; Purdue has no item page outside its app.
            pageUrl: null,
          }),
        ),
    }))
    return period(text(meal.Name), stations, hoursText(meal.Hours?.StartTime, meal.Hours?.EndTime))
  })
  return menu(
    school,
    date,
    school.cafe.sourceUrl,
    nextDays(today, 8),
    meals.filter((meal) => meal.name && meal.stations.length),
  )
}

async function loadPurdue(school, date, { fetchDocument, today }) {
  const url = `${PURDUE_API}locations/${encodeURIComponent(school.source.location)}/${date}`
  return parsePurdue(JSON.parse(await fetchDocument(url, 'application/json')), school, date, today)
}

/** Ingredients, allergens and nutrition of one Purdue food (opened on demand). */
function parsePurdueItem(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.Nutrition))
    throw new Error('Purdue food format changed')
  return {
    ingredients: text(data.Ingredients),
    labels: purdueLabels(data),
    nutrition: nutritionRows(
      data.Nutrition.map(({ Name, LabelValue, Value }) =>
        publishedRow(Name, LabelValue ?? (Value === undefined ? '' : String(Value))),
      ),
    ),
  }
}

// -------------------------------------------------------------- Berkeley ----

const BERKELEY_FILES = 'https://dining.berkeley.edu/wp-content/uploads/menus-exportimport/'
const BERKELEY_DIETS = { 'Vegan Option': 'Vegan', 'Vegetarian Option': 'Vegetarian' }

/** One day of one dining commons; `xml` is null when that day has no file yet. */
function parseBerkeley(xml, school, date, today) {
  const days = nextDays(today, 7)
  if (xml === null) return menu(school, date, school.cafe.sourceUrl, days, [])
  const $ = load(xml, { xmlMode: true })
  if (!$('EatecExchange').length) throw new Error('Berkeley menu format changed')
  const byMeal = new Map()
  $('EatecExchange > menu').each((_, element) => {
    const source = $(element)
    if (source.attr('servedate') !== date.replaceAll('-', '')) return
    const name = text(source.attr('mealperiodname')).replace(/^.*\s-\s/, '')
    if (!name) return
    const columns = text(source.children('nutrients').text()).split('|').map(text)
    if (!byMeal.has(name))
      byMeal.set(name, {
        hours: hoursText(source.attr('mealstarttime'), source.attr('mealendtime')),
        stations: new Map(),
      })
    const { stations } = byMeal.get(name)
    source.find('recipes > recipe').each((_, recipe) => {
      const row = $(recipe)
      const category = text(row.attr('category')) || 'Menu'
      if (!stations.has(category)) stations.set(category, [])
      const labels = [
        ...row
          .find('allergens > allergen')
          .filter((_, el) => text($(el).text()) === 'Yes')
          .map((_, el) => contains($(el).attr('id')))
          .get(),
        ...row
          .find('dietaryChoices > dietaryChoice')
          .filter((_, el) => text($(el).text()) === 'Yes')
          .map((_, el) => BERKELEY_DIETS[text($(el).attr('id'))] ?? text($(el).attr('id')))
          .get(),
      ]
      const values = String(row.attr('nutrients') ?? '').split('|')
      const approved = row.attr('approvedNutrition') === 'Yes'
      stations.get(category).push(
        item(text(row.attr('id')), text(row.attr('shortName') || row.attr('description')), {
          ingredients: text(row.children('ingredients').text())
            .replace(/\s*;\s*/g, ', ')
            .replace(/,\s*$/, ''),
          labels: [...new Set(labels.filter(Boolean))],
          nutrition: nutritionRows([
            nutritionRow(
              'Serving Size',
              `${text(row.attr('servingSize'))} ${text(row.attr('servingSizeUnit'))}`,
            ),
            ...(approved
              ? columns.map((label, index) => label && publishedRow(label, values[index]))
              : []),
          ]),
        }),
      )
    })
  })
  const meals = [...byMeal].map(([name, { hours, stations }]) =>
    period(
      name,
      [...stations].map(([stationName, items], index) => ({
        id: String(index),
        name: stationName,
        items: items.filter((food) => food.id && food.name),
      })),
      hours,
    ),
  )
  return menu(
    school,
    date,
    school.cafe.sourceUrl,
    days,
    meals.filter((meal) => meal.stations.length),
  )
}

async function loadBerkeley(school, date, { fetchDocument, today }) {
  const url = `${BERKELEY_FILES}${encodeURIComponent(school.source.file)}_${date.replaceAll('-', '')}.xml`
  try {
    return parseBerkeley(await fetchDocument(url, 'text/xml'), school, date, today)
  } catch (error) {
    // Files appear a few days ahead; a missing one is an unpublished day.
    if (error.status === 404) return parseBerkeley(null, school, date, today)
    throw error
  }
}

// ----------------------------------------------------------------- UMass ----

const UMASS_FEED = 'https://www.umassdining.com/foodpro-menu-ajax'
const UMASS_FIELDS = [
  ['Serving Size', 'serving-size'],
  ['Calories', 'calories'],
  ['Total Fat', 'total-fat'],
  ['Saturated Fat', 'sat-fat'],
  ['Trans Fat', 'trans-fat'],
  ['Cholesterol', 'cholesterol'],
  ['Sodium', 'sodium'],
  ['Total Carbohydrate', 'total-carb'],
  ['Dietary Fiber', 'dietary-fiber'],
  ['Sugars', 'sugars'],
  ['Protein', 'protein'],
]
const UMASS_MEALS = { grabngo: "Grab 'n' Go", 'late night': 'Late Night' }

function parseUmass(data, school, date, today) {
  if (!data || typeof data !== 'object' || Array.isArray(data))
    throw new Error('UMass menu format changed')
  const meals = Object.entries(data).map(([key, categories]) => {
    const name = UMASS_MEALS[key] ?? text(key).replace(/^\w/, (c) => c.toUpperCase())
    const stations = Object.entries(categories && typeof categories === 'object' ? categories : {})
      .filter(([, html]) => typeof html === 'string')
      .map(([category, html], stationIndex) => {
        const $ = load(html)
        const items = $('li.lightbox-nutrition > a[data-dish-name]')
          .map((itemIndex, element) => {
            const dish = $(element)
            const field = (name) => text(dish.attr(`data-${name}`))
            const diets = field('clean-diet-str')
              .split(',')
              .map(text)
              .filter((label) => label && label !== 'None' && !/^\d+$/.test(label))
            const allergens = field('allergens').split(',').map(text).filter(Boolean)
            return item(`${stationIndex}-${itemIndex}`, field('dish-name'), {
              ingredients: field('ingredient-list'),
              labels: [...new Set([...diets, ...allergens.map(contains)])],
              nutrition: nutritionRows(
                UMASS_FIELDS.map(([label, attribute]) => publishedRow(label, field(attribute))),
              ),
            })
          })
          .get()
          .filter((food) => food.name)
        return { id: String(stationIndex), name: text(category), items }
      })
    return period(name, stations)
  })
  return menu(
    school,
    date,
    school.cafe.sourceUrl,
    nextDays(today, 14),
    meals.filter((meal) => meal.name && meal.stations.length),
  )
}

async function loadUmass(school, date, { fetchDocument, today }) {
  const url = `${UMASS_FEED}?tid=${encodeURIComponent(school.source.tid)}&date=${encodeURIComponent(sourceDate(date))}`
  return parseUmass(JSON.parse(await fetchDocument(url, 'application/json')), school, date, today)
}

// ------------------------------------------------------------- Princeton ----

const PRINCETON_MENU = 'https://menus.princeton.edu/dining/_Foodpro/online-menu/menuDetails.asp'
const dayHeading = (date) =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`))

/** The "Label: value" pairs in one FoodPro nutrition block. */
function princetonFacts($, block) {
  const html = $(block).html() ?? ''
  return html
    .split(/<br\s*\/?>/i)
    .map((part) => {
      const row = load(`<div>${part}</div>`)('div')
      const label = text(row.find('strong').first().text()).replace(/:$/, '')
      return label
        ? [label, text(row.text()).slice(text(row.find('strong').first().text()).length)]
        : null
    })
    .filter(Boolean)
    .map(([label, value]) => [label, text(value)])
}

function parsePrinceton(html, school, date, url) {
  const $ = load(html)
  const heading = $('#menuInfoHeader')
  if (!heading.length) throw new Error('Princeton menu format changed')
  const dates = [
    ...new Set(
      $('a.menuDates[href]')
        .map((_, link) => isoDate(new URL($(link).attr('href'), url).searchParams.get('dtdate')))
        .get()
        .filter(Boolean),
    ),
  ]
  // The page names the day it shows; anything else is not the requested menu.
  const meals = !text(heading.text()).includes(dayHeading(date))
    ? []
    : $('.mealCard')
        .map((_, card) => {
          const header = $(card).find('.card-header').first().clone()
          header.children().remove()
          const stations = [{ id: '0', name: 'Menu', items: [] }]
          $(card)
            .find('.mealStation, .accordion-item')
            .each((index, element) => {
              const row = $(element)
              if (row.hasClass('mealStation')) {
                stations.push({ id: String(stations.length), name: text(row.text()), items: [] })
                return
              }
              const name = text(row.find('.title').first().text())
              if (!name) return
              const facts = princetonFacts($, row.find('.nutritionFact').first())
              const fact = (label) => facts.find(([key]) => key === label)?.[1] ?? ''
              stations.at(-1).items.push(
                item(
                  text(row.find('[data-recipeid]').attr('data-recipeid')) || String(index),
                  name,
                  {
                    ingredients: fact('Ingredients'),
                    labels: fact('Allergens')
                      .split(/,\s*/)
                      .map(text)
                      .filter(Boolean)
                      .map((allergen) =>
                        /^ingredients include/i.test(allergen) ? allergen : contains(allergen),
                      ),
                    nutrition: nutritionRows(
                      facts
                        .filter(([label]) => !['Ingredients', 'Allergens'].includes(label))
                        .map(([label, value]) => publishedRow(label, value)),
                    ),
                  },
                ),
              )
            })
          return period(text(header.text()), stations)
        })
        .get()
        .filter((meal) => meal.name && meal.stations.length)
  return menu(school, date, url, dates.includes(date) ? dates : [...dates, date].sort(), meals)
}

async function loadPrinceton(school, date, { fetchDocument }) {
  const params = new URLSearchParams({
    myaction: 'read',
    sName: 'Princeton University Campus Dining',
    dtdate: sourceDate(date),
    locationNum: school.source.locationNum,
    locationName: school.source.locationName,
    naFlag: '1',
  })
  const url = `${PRINCETON_MENU}?${params}`
  return parsePrinceton(await fetchDocument(url), school, date, url)
}

// -------------------------------------------------------------- Maryland ----

const MARYLAND_MENU = 'https://nutrition.umd.edu/'
const MARYLAND_ICONS = { vegetarian: 'Vegetarian', vegan: 'Vegan', halalfriendly: 'Halal' }

function marylandLabel(alt) {
  const label = text(alt)
  const diet = MARYLAND_ICONS[label.toLowerCase()]
  if (diet) return diet
  const allergen = label.match(/^Contains\s+(.+)$/i)?.[1]?.replace(/_/g, ' ')
  return allergen ? contains(allergen.replace(/^\w/, (c) => c.toUpperCase())) : label
}

/**
 * One day of one dining hall. The page does not name its date, but it answers
 * each `dtdate` separately and a date it cannot read gives an empty page, so the
 * requested date is trusted, as with UT Austin's feed. Nutrition is on each
 * food's FoodPro label page, read when the food is opened (parseDishDetails).
 */
function parseMaryland(html, school, date, url, today) {
  const $ = load(html)
  if (!$('#location-select-menu').length) throw new Error('Maryland menu format changed')
  const meals = $('a.nav-link[href^="#pane-"]')
    .map((_, tab) => {
      // The tab's href comes from the page: only a plain "#pane-…" id is looked up,
      // never used as a selector (a changed page could select anything with it).
      const id = /^#(pane-[\w-]+)$/.exec($(tab).attr('href') ?? '')?.[1]
      const pane = id ? $(`[id="${id}"]`) : $([])
      const stations = pane
        .find('.card')
        .map((index, card) => ({
          id: String(index),
          name: text($(card).find('.card-title').first().text()),
          items: $(card)
            .find('.menu-item-row')
            .map((itemIndex, row) => {
              const link = $(row).find('a.menu-item-name').first()
              const detailUrl = safeDetailLink(link.attr('href'), url, '/label.aspx')
              const id = detailUrl
                ? new URL(detailUrl).searchParams.get('RecNumAndPort')
                : `${index}-${itemIndex}`
              return item(id, text(link.text()), {
                detailUrl,
                labels: [
                  ...new Set(
                    $(row)
                      .find('img.nutri-icon[alt]')
                      .map((_, image) => marylandLabel($(image).attr('alt')))
                      .get()
                      .filter(Boolean),
                  ),
                ],
              })
            })
            .get()
            .filter((food) => food.name),
        }))
        .get()
      return period(text($(tab).text()), stations)
    })
    .get()
  return menu(
    school,
    date,
    url,
    nextDays(today, 8),
    meals.filter((meal) => meal.name && meal.stations.length),
  )
}

async function loadMaryland(school, date, { fetchDocument, today }) {
  const params = new URLSearchParams({
    locationNum: school.source.locationNum,
    dtdate: sourceDate(date),
  })
  const url = `${MARYLAND_MENU}?${params}`
  return parseMaryland(await fetchDocument(url), school, date, url, today)
}

// ------------------------------------------------------------- UC San Diego ----

const UCSD_BASE = 'https://hdh-web.ucsd.edu/dining/apps/diningservices/'
const UCSD_DETAIL_PATH = '/dining/apps/diningservices/Nutrition/Nutritionfacts2'
// Icons that are not about what is in the food.
const UCSD_SKIP_ICONS = new Set(['Sustainability', 'Wellness'])
const MONTHS =
  'January February March April May June July August September October November December'.split(' ')

/** "Friday, December 11, 2026" as 2026-12-11, or null. */
function longDateIso(value) {
  const [, month, day, year] = text(value).match(/([A-Z][a-z]+)\s+(\d{1,2}),\s+(\d{4})$/) ?? []
  const index = MONTHS.indexOf(month)
  return index < 0 ? null : `${year}-${String(index + 1).padStart(2, '0')}-${day.padStart(2, '0')}`
}

function ucsdLabel(title) {
  const label = text(title)
  if (!label || UCSD_SKIP_ICONS.has(label)) return ''
  const allergen = label.match(/^Contains\s*(.+)$/)?.[1]
  return allergen ? contains(allergen.replace(/([a-z])([A-Z])/g, '$1 $2')) : label
}

/**
 * One day of one restaurant. The page lists its days as links with a day
 * number; the requested date must be the one the page lists for `dayNum`,
 * otherwise (the campus day changed between our clock and theirs) it is not shown.
 */
function parseUcsd(html, school, date, url, dayNum) {
  const $ = load(html)
  const dayLinks = $('a[href*="dayNum="][data-value]')
  if (!dayLinks.length || !$('.meal-category').length)
    throw new Error('UC San Diego menu format changed')
  const days = new Map(
    dayLinks
      .map((_, link) => [[String($(link).attr('data-value')), longDateIso($(link).text())]])
      .get(),
  )
  const dates = [...new Set([...days.values()].filter(Boolean))].sort()
  const meals =
    days.get(String(dayNum)) !== date
      ? []
      : $('.meal-category[id]')
          .map((_, category) => {
            const name = text($(category).attr('id').replace(/_/g, ' '))
            const stations = $(category)
              .find('.menu-category-section')
              .map((index, section) => {
                const items = []
                let subStation = ''
                // Items are listed twice (large and small screens); read the large list.
                $(section)
                  .find('.panel-heading, .d-lg-block .menU-item-row')
                  .each((itemIndex, element) => {
                    const row = $(element)
                    if (row.hasClass('panel-heading')) {
                      subStation = text(row.text())
                      return
                    }
                    const link = row.find('a.sublocsitem').first()
                    const detailUrl = safeDetailLink(link.attr('href'), url, UCSD_DETAIL_PATH)
                    const params = detailUrl ? new URL(detailUrl).searchParams : null
                    const calories = text(row.find('.cals').text()).match(
                      /^(\d+(?:\.\d+)?)\s*Cals?$/i,
                    )
                    items.push(
                      item(
                        params
                          ? `${params.get('id')}-${params.get('recId')}`
                          : `${index}-${itemIndex}`,
                        text(link.text()),
                        {
                          description: text(row.find('.proI').text()),
                          detailUrl,
                          labels: [
                            ...new Set(
                              row
                                .find('img[title]')
                                .map((_, image) => ucsdLabel($(image).attr('title')))
                                .get()
                                .filter(Boolean),
                            ),
                          ],
                          nutrition: calories
                            ? nutritionRows([publishedRow('Calories', calories[1])])
                            : [],
                          price: text(row.find('.item-price').text()),
                          subStation,
                        },
                      ),
                    )
                  })
                return {
                  id: String(index),
                  name: text($(section).find('h3').first().text()),
                  items: items.filter((food) => food.name),
                }
              })
              .get()
            return period(name, stations)
          })
          .get()
          .filter((meal) => meal.name && meal.stations.length)
  return menu(school, date, url, dates.includes(date) ? dates : [...dates, date].sort(), meals)
}

async function loadUcsd(school, date, { fetchDocument, today }) {
  const dayNum = Math.round((Date.parse(date) - Date.parse(today)) / 86400000)
  const params = new URLSearchParams({
    locId: school.source.locId,
    locDetID: school.source.locDetID,
    dayNum: String(dayNum),
  })
  const url = `${UCSD_BASE}Restaurants/Venue_V3?${params}`
  // The site offers today and the next six days only; other days have no menu.
  if (dayNum < 0 || dayNum > 6) return menu(school, date, url, nextDays(today, 7), [])
  return parseUcsd(await fetchDocument(url), school, date, url, dayNum)
}

/** Serving, nutrition and ingredients of one UC San Diego food. */
function parseUcsdItem(html) {
  const $ = load(html)
  const facts = $('table[summary="Nutrition Values per serving size"]')
  if (!facts.length) throw new Error('UC San Diego food format changed')
  const rows = [
    nutritionRow(
      'Serving Size',
      text(
        $('p')
          .filter((_, el) => /^Serving Size\b/.test(text($(el).text())))
          .first()
          .text(),
      ).replace(/^Serving Size\s*/, ''),
    ),
    ...$('table[summary="Amount per serving"] tr')
      .map((_, tr) => publishedRow($(tr).find('th').text(), $(tr).find('td').text()))
      .get(),
    ...facts
      .find('td')
      .map((_, td) => {
        const [, label, amount] =
          text($(td).text()).match(/^(.*?)\s+([<>]?\s*\d+(?:\.\d+)?\s*[a-zµ]*)$/i) ?? []
        return label ? publishedRow(label, amount) : null
      })
      .get(),
  ]
  const ingredients = $('h2')
    .filter((_, el) => text($(el).text()) === 'Ingredients')
    .first()
    .next('p')
  return { ingredients: text(ingredients.text()), nutrition: nutritionRows(rows) }
}

// ------------------------------------------------------- Boston University ----

// Badges that are not about what is in the food.
const BU_SKIP_DIETS = new Set(['cool-food'])

/**
 * One day of one BU dining hall. `?menu_day=` answers with that day's meal
 * periods, whose ids start with the date, so another day is never shown.
 */
function parseBu(html, school, date, url, today) {
  const $ = load(html)
  // Between terms the page has only "Menu not available." where the menu goes.
  const noMenu = /not available/i.test($('.menu-warning').text())
  if (!noMenu && !$('.menu-meal-period, .js-menu-bydate, .menu-nodata').length)
    throw new Error('Boston University menu format changed')
  const meals = $('li.menu-meal-period[id]')
    .filter((_, element) => $(element).attr('id').startsWith(`${date}-`))
    .map((_, element) => {
      const meal = $(element)
      const title = meal.find('.menu-meal-period-title').first().clone()
      const hours = text(title.find('.js-meal-period-times').text())
      title.find('.js-meal-period-times').remove()
      const stations = new Map()
      meal.find('li.menu-item').each((index, element) => {
        const dish = $(element)
        const wrapper = dish.find('.menu-item-wrapper').first()
        const station = text(wrapper.find('.js-sortby-station').first().text()) || 'Menu'
        const facts = dish.find('section.nutrition-facts').first()
        if (!stations.has(station)) stations.set(station, [])
        stations.get(station).push(
          item(
            `${meal.attr('id')}-${index}`,
            text(wrapper.find('.menu-item-title').first().text()),
            {
              description: text(wrapper.find('.menu-description').first().text()),
              ingredients: text(facts.find('.nutrition-facts-ingredients').first().text()).replace(
                /^Ingredients:\s*/,
                '',
              ),
              labels: [
                ...new Set([
                  ...wrapper
                    .find('.menu-item-dietary-restriction li')
                    .filter((_, li) => !BU_SKIP_DIETS.has($(li).attr('class')))
                    .map((_, li) => text($(li).text()))
                    .get(),
                  ...facts
                    .find('.nutrition-facts-allergens li')
                    .map((_, li) => contains($(li).text()))
                    .get(),
                ]),
              ].filter(Boolean),
              nutrition: nutritionRows([
                publishedRow(
                  'Serving Size',
                  text(facts.find('.nutrition-serving-size').first().text()).replace(
                    /^Serving size\s*/i,
                    '',
                  ),
                ),
                ...facts
                  .find('table.nutrition-label tr')
                  .map((_, tr) =>
                    publishedRow(
                      $(tr).find('.nutrition-label-nutrient').text(),
                      $(tr).find('.nutrition-label-amount').text(),
                    ),
                  )
                  .get(),
              ]),
            },
          ),
        )
      })
      return period(
        text(title.text()),
        [...stations].map(([name, items], index) => ({
          id: String(index),
          name,
          items: items.filter((food) => food.name),
        })),
        hours,
      )
    })
    .get()
  return menu(
    school,
    date,
    url,
    nextDays(today, 7),
    meals.filter((meal) => meal.name && meal.stations.length),
  )
}

async function loadBu(school, date, { fetchDocument, today }) {
  const url = `https://www.bu.edu/dining/location/${encodeURIComponent(school.source.location)}/?menu_day=${date}`
  return parseBu(await fetchDocument(url), school, date, url, today)
}

// ----------------------------------------------------------------- Brown ----

// The feed Brown's own menu site (menus.dining.brown.edu) reads: every location,
// today and the next six days. Nutrition is per food, read when one is opened.
const BROWN_MENUS = 'https://esb-level1.brown.edu/services/oit/sys/brown-dining/v1/menus'
const BROWN_NUTRITION = 'https://menus.dining.brown.edu/api/get_nutrition'
const BROWN_PAGES = 'https://menus.dining.brown.edu/nutrition/'
// Icon codes as Brown's menu site names them.
const BROWN_ICONS = {
  HL: 'Halal',
  VGN: 'Vegan',
  VGTN: 'Vegetarian',
  KSHR: 'Kosher',
  SO: 'Prepared in shared oil',
}
// Brown's field names as nutrition label names (publishedRow reads those).
const BROWN_NUTRIENTS = {
  calories: 'Calories',
  fat: 'Total Fat',
  saturatedFat: 'Saturated Fat',
  transFat: 'Trans Fat',
  cholesterol: 'Cholesterol',
  sodium: 'Sodium',
  carbohydrates: 'Total Carbohydrate',
  fiber: 'Dietary Fiber',
  sugars: 'Total Sugars',
  addedSugar: 'Added Sugars',
  protein: 'Protein',
  vitaminD: 'Vitamin D',
  calcium: 'Calcium',
  iron: 'Iron',
  potassium: 'Potassium',
}
const titleCase = (value) =>
  text(value)
    .toLowerCase()
    .replace(/(^|[\s/-])([a-z])/g, (_, gap, letter) => gap + letter.toUpperCase())

function brownLabels(food) {
  return [
    ...new Set([
      ...(Array.isArray(food.icons) ? food.icons : []).map((code) => BROWN_ICONS[code]),
      ...(Array.isArray(food.allergens) ? food.allergens : [])
        .filter((name) => text(name))
        .map((name) => contains(titleCase(name))),
    ]),
  ].filter(Boolean)
}

function parseBrown(data, school, date, today) {
  if (!Array.isArray(data)) throw new Error('Brown menu format changed')
  const location = data.find((place) => place?.locationId === school.source.location)
  if (!location || typeof location.meals !== 'object' || location.meals === null)
    throw new Error('Brown menu format changed')
  const dates = Object.keys(location.meals)
    .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= today)
    .sort()
  const meals = (Array.isArray(location.meals[date]) ? location.meals[date] : [])
    .filter((meal) => !meal.menu?.date || meal.menu.date === date)
    .map((meal) => {
      const stations = (Array.isArray(meal.menu?.stations) ? meal.menu.stations : []).map(
        (station, index) => ({
          id: String(station.stationId ?? index),
          name: text(station.name),
          items: (Array.isArray(station.items) ? station.items : [])
            .filter((food) => text(food.itemId) && text(food.item))
            .map((food) => {
              const type = food.itemType === 'ingredient' ? 'ingredient' : 'recipe'
              return item(`${type}-${text(food.itemId)}`, text(food.item), {
                description: text(food.description),
                labels: brownLabels(food),
                detailUrl: `${BROWN_NUTRITION}?${new URLSearchParams({ id: text(food.itemId), type })}`,
                // The same food on Brown's menu site, for people (the API answers in JSON).
                pageUrl: `${BROWN_PAGES}${encodeURIComponent(text(food.itemId))}?${new URLSearchParams({ type })}`,
              })
            }),
        }),
      )
      const { start = '', end = '' } = meal.menu?.hours ?? {}
      return period(
        text(meal.meal) || text(meal.name),
        stations.filter((station) => station.name && station.items.length),
        hoursText(String(start).slice(11, 16), String(end).slice(11, 16)),
      )
    })
  return menu(
    school,
    date,
    school.cafe.sourceUrl,
    dates,
    meals.filter((meal) => meal.name && meal.stations.length),
  )
}

async function loadBrown(school, date, { fetchCached, today }) {
  // The feed holds every day of every hall, so it is fetched once and shared.
  return parseBrown(
    await fetchCached(BROWN_MENUS, 'application/json', JSON.parse),
    school,
    date,
    today,
  )
}

/** Ingredients and nutrition of one Brown food, per serving as Brown shows it first. */
function parseBrownItem(data) {
  const perServing = data?.portionValues && typeof data.portionValues === 'object'
  const values = perServing ? data.portionValues : data?.baseValues
  if (!values || typeof values !== 'object') throw new Error('Brown food format changed')
  const serving = perServing
    ? text(`${data.itemPortionSize ?? ''} ${data.itemPortionSizeUnit ?? ''}`)
    : '100 g'
  return {
    ingredients: text(load(`<p>${data.ingredients ?? ''}</p>`).text()),
    labels: brownLabels(data),
    nutrition: nutritionRows([
      serving ? publishedRow('Serving Size', serving) : null,
      ...Object.entries(BROWN_NUTRIENTS).map(([key, label]) =>
        values[key]?.amount === undefined ? null : publishedRow(label, String(values[key].amount)),
      ),
    ]),
  }
}

const OPEN_SOURCES = {
  purdue: {
    load: loadPurdue,
    detail: { type: 'application/json', parse: (body) => parsePurdueItem(JSON.parse(body)) },
  },
  berkeley: { load: loadBerkeley },
  umass: { load: loadUmass },
  princeton: { load: loadPrinceton },
  // Food details use the FoodPro label parser (parseDishDetails), like Harvard.
  maryland: { load: loadMaryland },
  bu: { load: loadBu },
  brown: {
    load: loadBrown,
    detail: { type: 'application/json', parse: (body) => parseBrownItem(JSON.parse(body)) },
  },
  ucsd: { load: loadUcsd, detail: { type: 'text/html', parse: parseUcsdItem } },
}

module.exports = {
  OPEN_SOURCES,
  parseBerkeley,
  parseBrown,
  parseBrownItem,
  parseBu,
  parseMaryland,
  parsePrinceton,
  parsePurdue,
  parsePurdueItem,
  parseUcsd,
  parseUcsdItem,
  parseUmass,
  publishedRow,
}
