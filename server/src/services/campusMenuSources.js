const { load } = require('cheerio')
const { plainText } = require('./bonAppetitParser')
const { minuteClock, serviceWindow } = require('../../../shared/planningEligibility.js')

const text = (value) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
const dateLabel = (date) => ({ date, label: date })
const sourceDate = (date) => `${date.slice(5, 7)}/${date.slice(8, 10)}/${date.slice(0, 4)}`
const isoDate = (value) => {
  const [, month, day, year] = String(value).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/) || []
  return year ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : null
}
const longDate = (date) =>
  new Intl.DateTimeFormat('en-US', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`))

const nutrients = {
  calories: ['calories', 'Calories', 'kcal'],
  cals: ['calories', 'Calories', 'kcal'],
  'serving size': ['servingSize', 'Serving Size', ''],
  fat: ['fatContent', 'Total Fat', 'g'],
  'total fat': ['fatContent', 'Total Fat', 'g'],
  'fat-t': ['fatContent', 'Total Fat', 'g'],
  'fat-s': ['saturatedFat', 'Saturated Fat', 'g'],
  tfa: ['transFat', 'Trans Fat', 'g'],
  'trans fatty acid': ['transFat', 'Trans Fat', 'g'],
  carb: ['carbohydrateContent', 'Total Carbohydrate', 'g'],
  'total carbohydrate': ['carbohydrateContent', 'Total Carbohydrate', 'g'],
  carbohydrates: ['carbohydrateContent', 'Total Carbohydrate', 'g'],
  prot: ['proteinContent', 'Protein', 'g'],
  protein: ['proteinContent', 'Protein', 'g'],
  sugar: ['sugar', 'Total Sugars', 'g'],
  sugars: ['sugar', 'Total Sugars', 'g'],
  sugadd: ['addedSugar', 'Added Sugars', 'g'],
  fiber: ['fiber', 'Dietary Fiber', 'g'],
  sod: ['sodium', 'Sodium', 'mg'],
  chol: ['cholesterol', 'Cholesterol', 'mg'],
  calc: ['calcium', 'Calcium', 'mg'],
  potas: ['potassium', 'Potassium', 'mg'],
  'd-mcg': ['vitaminD', 'Vitamin D', 'mcg'],
}

function nutritionRow(label, amount, factor = 1) {
  const raw = text(label).toLowerCase()
  // An exact name first: stripping "-mcg" would turn 'd-mcg' into an unknown 'd'.
  const key = Object.hasOwn(nutrients, raw) ? raw : raw.replace(/\s*\(g\)$|\s*-\s*mcg$|\.$/g, '')
  const [id, name, defaultUnit] = Object.hasOwn(nutrients, key)
    ? nutrients[key]
    : [key.replace(/\s+(\w)/g, (_, c) => c.toUpperCase()), text(label), '']
  const match = text(amount).match(/^([<>≤≥]?\s*\d+(?:\.\d+)?)\s*(.*)$/)
  if (!match || !key) return null
  const [, rawValue, unit] = match
  const value = factor === 1 ? rawValue : String(Number((Number(rawValue) * factor).toFixed(5)))
  return value === 'NaN'
    ? null
    : { id, label: name, value, unit: (unit || defaultUnit).toLowerCase().replace(/^µg$/, 'mcg') }
}

function nutritionRows(rows) {
  return [...new Map(rows.filter(Boolean).map((row) => [row.id, row])).values()]
}

function item(id, name, fields) {
  return {
    id,
    name,
    description: '',
    ingredients: '',
    labels: [],
    nutrition: [],
    price: '',
    sizes: [],
    subStation: '',
    ...fields,
  }
}

function menu(school, date, sourceUrl, dates, meals) {
  return {
    school: { id: school.id, name: school.name },
    cafe: { ...school.cafe, sourceUrl, weeklyMenuUrl: null, currentStatus: '' },
    timezone: school.timezone,
    date,
    sourceUrl,
    availableDates: dates.map(dateLabel),
    hours: {
      daily: meals.filter((meal) => meal.hours).map(({ name, hours }) => ({ name, hours })),
      weekly: [],
    },
    meals,
    otherCafes: [],
  }
}

function period(name, stations, hours = '') {
  return {
    id: name.toLowerCase(),
    name,
    hours,
    stations: stations.filter((station) => station.items.length),
  }
}

function safeDetailLink(value, base, path) {
  if (!value) return null
  const url = new URL(value, base)
  return url.origin === new URL(base).origin && url.pathname === path ? url.href : null
}

function davisMealHours($, date, meal, stations) {
  if (!stations.length) return ''
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay()
  const hoursHeading = weekday === 0 || weekday === 6 ? 'Saturday–Sunday' : 'Monday–Friday'
  const row = $('.zone-hours')
    .first()
    .children('h3')
    .filter((_, el) => text($(el).text()) === hoursHeading)
    .next()
  const mealHours = row.children().filter((_, el) => text($(el).find('h4').text()) === meal)
  const byZone = new Map(
    mealHours
      .find('li')
      .map((_, el) => {
        const zone = text($(el).find('strong').text())
        const hours = text($(el).text())
          .slice(zone.length + 1)
          .trim()
        // A single suffix applies to both endpoints only when the resulting range is increasing.
        const explicit = hours.replace(
          /^(\d{1,2}(?::\d{2})?)\s*[–-]\s*(\d{1,2}(?::\d{2})?)\s*(AM|PM)$/i,
          '$1 $3 - $2 $3',
        )
        return [[`${zone} Zone`, serviceWindow(explicit)]]
      })
      .get(),
  )
  const windows = stations.map(({ name }) => byZone.get(name))
  if (windows.some((window) => !window)) return ''
  const start = Math.max(...windows.map((window) => window.start))
  const end = Math.min(...windows.map((window) => window.end))
  return start < end ? `${minuteClock(start)} - ${minuteClock(end)}` : ''
}

function parseDavis(html, school, date) {
  const $ = load(html)
  const base = html.match(/<!--\s*Date Check:\s*(\d{4}-\d{2}-\d{2})\s*-->/)?.[1]
  const tabs = $('#myTabContent > .tab-pane').toArray()
  if (!base || !tabs.length) throw new Error('Davis menu format changed')
  const weekStart = new Date(`${base}T12:00:00Z`)
  weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay())
  const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  const dates = tabs.map((tab) => {
    const index = weekdays.indexOf(tab.attribs.id)
    return index < 0
      ? null
      : new Date(weekStart.getTime() + index * 86400000).toISOString().slice(0, 10)
  })
  // UC Davis publishes only the current Sunday-Saturday week, and some days (often
  // weekends) have no items. Offer only days with a published menu (issue 86); the
  // client still adds the chosen date, which then shows "No menu published".
  const published = dates.filter(
    (value, index) => value && $(tabs[index]).find('a.nutrition-panel').length > 0,
  )
  const day = $(tabs[dates.indexOf(date)] ?? [])
  const meals = day
    .find('.dcMenuListing > div')
    .filter((_, el) =>
      /^(Breakfast|Lunch|Dinner|Brunch)$/i.test(text($(el).children('h2,h3,h4').first().text())),
    )
    .map((_, el) => {
      const name = text($(el).children('h2,h3,h4').first().text())
      const stations = $(el)
        .find('.dcMenuContainer')
        .map((index, container) => {
          const items = $(container)
            .find('.panel:has(a.nutrition-panel)')
            .map((itemIndex, panel) => {
              const link = $(panel).find('a.nutrition-panel').first()
              const details = $(panel).find('.mealDetails')
              const facts = Object.fromEntries(
                details
                  .find('p:has(strong)')
                  .map((_, row) => {
                    const field = text($(row).find('strong').first().text())
                    return [
                      [field, text($(row).text()).slice(field.length).replace(/^:\s*/, '').trim()],
                    ]
                  })
                  .get(),
              )
              const labels = details
                .find('img[alt]')
                .map((_, image) => text($(image).attr('alt')))
                .get()
              if (facts.Contains)
                labels.push(
                  ...facts.Contains.replace(/\.$/, '')
                    .split(/,\s*/)
                    .map((name) => `Contains ${name}`),
                )
              return item(
                link.attr('aria-controls') || `${index}-${itemIndex}`,
                text(link.text()),
                {
                  ingredients: facts.Ingredients || '',
                  labels: [...new Set(labels.filter(Boolean))],
                  nutrition: nutritionRows(
                    Object.entries(facts)
                      .filter(([label]) => !['Ingredients', 'Contains'].includes(label))
                      .map(([label, value]) => nutritionRow(label, value)),
                  ),
                },
              )
            })
            .get()
          return {
            id: String(index),
            name: text($(container).parent().children('h2,h3,h4,h5').first().text()),
            items,
          }
        })
        .get()
        .filter((station) => station.items.length)
      return period(name, stations, davisMealHours($, date, name, stations))
    })
    .get()
    .filter((meal) => meal.stations.length)
  return menu(school, date, school.cafe.sourceUrl, published, meals)
}

function parseTexas(data, school, date) {
  if (!data.days || !data.data_object?.recipes_data)
    throw new Error('UT Austin menu format changed')
  const dates = Object.keys(data.days).map(isoDate).filter(Boolean).sort()
  const locations = data.days[sourceDate(date)]?.locations ?? []
  const location = locations.find(({ locationNum }) => locationNum === '12')
  const recipes = data.data_object.recipes_data
  const legend = data.data_object.global_data?.legendInfo ?? {}
  const meals = (location?.meals ?? [])
    .map((meal) => {
      const stations = [{ id: '0', name: 'Menu', items: [] }]
      for (const entry of meal.recipes ?? []) {
        if (!entry.number) {
          stations.push({
            id: String(stations.length),
            name: text(entry.name).replace(/^--\s*|\s*--$/g, ''),
            items: [],
          })
          continue
        }
        const recipe = recipes[entry.number] ?? {}
        const unit = text(recipe.portionUnit)
        const portion = text(entry.serv || recipe.portionSize)
        const factor = unit.toLowerCase() === 'each' && Number(portion) > 0 ? Number(portion) : 1
        const labels = (recipe.legends ?? []).map((id) => text(legend[`${id}_lbl`])).filter(Boolean)
        stations.at(-1).items.push(
          item(`${entry.number}-${entry.serv}`, plainText(entry.name), {
            ingredients: plainText(recipe.ingredients),
            labels: [
              ...new Set(labels.map((label) => (label === 'Halal Friendly' ? 'Halal' : label))),
            ],
            nutrition: nutritionRows([
              unit && nutritionRow('Serving Size', `${portion} ${unit}`),
              ...(recipe.nutrients ?? []).map(({ name, value, unit }) =>
                nutritionRow(name, `${value} ${unit}`, factor),
              ),
            ]),
          }),
        )
      }
      return period(meal.mealName, stations)
    })
    .filter((meal) => meal.stations.length)
  return menu(school, date, school.cafe.sourceUrl, dates, meals)
}

function parseUcla(html, school, date, url) {
  const $ = load(html)
  const options = $('#jump-to-date option[value]')
  if (!options.length) throw new Error('UCLA menu format changed')
  const dates = options
    .map((_, option) => $(option).val())
    .get()
    .filter(Boolean)
  const byMeal = new Map()
  if (options.filter('[selected]').val() === date) {
    $('.meal-station[id]').each((index, station) => {
      const name = $(station).attr('id').split('-')[0].toLowerCase()
      if (!['breakfast', 'brunch', 'lunch', 'dinner'].includes(name)) return
      const items = $(station)
        .find('.recipe-card')
        .map((itemIndex, card) => {
          const detailUrl = safeDetailLink(
            $(card).find('.recipe-detail-link').attr('href'),
            url,
            '/menu-item/',
          )
          const labels = $(card)
            .find('img[alt]')
            .map((_, img) => {
              const label = text($(img).attr('title') || $(img).attr('alt'))
              return $(img).hasClass('de-allergen-icon') && !label.startsWith('Contains ')
                ? `Contains ${label}`
                : label
            })
            .get()
            .filter((label) => label && label !== 'Contains ')
          return item(
            detailUrl ? new URL(detailUrl).searchParams.get('recipe') : `${index}-${itemIndex}`,
            text($(card).find('h3').text()),
            { detailUrl, labels: [...new Set(labels)] },
          )
        })
        .get()
        .filter((food) => food.name)
      if (!byMeal.has(name)) byMeal.set(name, [])
      byMeal
        .get(name)
        .push({ id: String(index), name: text($(station).find('h2').first().text()), items })
    })
  }
  const meals = [...byMeal].map(([name, stations]) =>
    period(name[0].toUpperCase() + name.slice(1), stations),
  )
  return menu(school, date, url, dates, meals)
}

const HARVARD_MENU =
  'https://www.foodpro.huds.harvard.edu/foodpro/shtmenu.aspx?sName=HARVARD+UNIVERSITY+DINING+SERVICES&locationNum=30&locationName=Dining+Hall&naFlag=1'

async function loadHarvard(school, date, fetchPage) {
  const url = `${HARVARD_MENU}&WeeksMenus=This+Week%27s+Menus&myaction=read&dtdate=${encodeURIComponent(sourceDate(date))}`
  const $ = load(await fetchPage(url))
  const options = $('option[value*="dtdate="]')
  if (!options.length) throw new Error('Harvard menu format changed')
  const dates = options
    .map((_, option) => isoDate(new URL($(option).val(), url).searchParams.get('dtdate')))
    .get()
    .filter(Boolean)
  const selected = options.filter('[selected]').val()
  const matchesDate =
    selected && isoDate(new URL(selected, url).searchParams.get('dtdate')) === date
  const mealLinks = matchesDate ? $('a[href*="longmenucopy.aspx"]').toArray() : []
  const meals = await Promise.all(
    mealLinks.slice(0, 4).map(async (link) => {
      const mealUrl = safeDetailLink($(link).attr('href'), url, '/foodpro/longmenucopy.aspx')
      const name = text($(link).text()).replace(/\s+Menu$/i, '')
      if (!mealUrl || !name) throw new Error('Invalid Harvard meal link')
      const mealPage = load(await fetchPage(mealUrl))
      if (!mealPage('.longmenugridheader').text().includes(longDate(date)))
        throw new Error('Harvard returned a different menu date')
      const stations = [{ id: '0', name: 'Menu', items: [] }]
      mealPage('.longmenucolmenucat, .longmenucoldispname').each((index, element) => {
        const row = mealPage(element)
        const name = text(row.text())
        if (row.hasClass('longmenucolmenucat')) {
          stations.push({
            id: String(stations.length),
            name: name.replace(/^--\s*|\s*--$/g, ''),
            items: [],
          })
        } else if (name) {
          const detailUrl = safeDetailLink(
            row.find('a').attr('href'),
            mealUrl,
            '/foodpro/menudetail.aspx',
          )
          const code = row.find('input[name="recipe"]').val()
          const tableRow = row.closest('table').closest('table').parent().closest('tr')
          const serving = nutritionRow(
            'Serving Size',
            tableRow.find('.longmenucolportions').first().text(),
          )
          const labels = row
            .closest('tr')
            .find('img')
            .map((_, image) => {
              const file = mealPage(image).attr('src')?.split('/').at(-1)?.toLowerCase()
              return { 'vgn.gif': 'Vegan', 'veg.gif': 'Vegetarian', 'halal.gif': 'Halal' }[file]
            })
            .get()
            .filter(Boolean)
          stations.at(-1).items.push(
            item(code || String(index), name, {
              detailUrl,
              labels,
              nutrition: nutritionRows([serving]),
            }),
          )
        }
      })
      return period(name, stations)
    }),
  )
  return menu(
    school,
    date,
    url,
    dates,
    meals.filter((meal) => meal.stations.length),
  )
}

function parseDishDetails(html, schoolId) {
  const $ = load(html)
  if (schoolId === 'ucla') {
    if (!$('#nutrition').length) throw new Error('UCLA dish format changed')
    const fields = $('#nutrition .nutritive-table td:has(span)')
      .map((_, td) => {
        const label = text($(td).find('span').first().text())
        return nutritionRow(label, text($(td).text()).slice(label.length))
      })
      .get()
    const serving = text(
      $('#nutrition')
        .contents()
        .filter((_, node) => node.type === 'text')
        .first()
        .text(),
    )
    const calories = text($('#nutrition .single-calories').text()).replace(/^Calories\s*/, '')
    const ingredients = $('strong')
      .filter((_, el) => text($(el).text()) === 'Ingredients:')
      .parent()
      .next()
    const ingredientList = ingredients
      .find('li')
      .map((_, el) => text($(el).text()))
      .get()
    return {
      ingredients: ingredientList.length ? ingredientList.join(', ') : text(ingredients.text()),
      nutrition: nutritionRows([
        nutritionRow('Serving Size', serving),
        nutritionRow('Calories', calories),
        ...fields,
      ]),
    }
  }
  if (!$('.nutfactsheader').length) throw new Error('Harvard dish format changed')
  const fields = $('.nutfactstopnutrient')
    .map((_, el) => {
      const [, label, amount] =
        text($(el).text()).match(/^(.+?)\s+(\d+(?:\.\d+)?\s*(?:kcal|mcg|µg|mg|g))$/i) || []
      return label ? nutritionRow(label, amount) : null
    })
    .get()
  return {
    ingredients: text($('.labelingredientsvalue').text()),
    labels: text($('.labelallergensvalue').text())
      .split(/,\s*/)
      .filter(Boolean)
      .map((name) => `Contains ${name}`),
    nutrition: nutritionRows([
      nutritionRow('Serving Size', $('.nutfactsservsize').last().text()),
      ...fields,
    ]),
  }
}

module.exports = {
  loadHarvard,
  parseDavis,
  parseTexas,
  parseUcla,
  parseDishDetails,
  // Shared with the other source modules (openMenuSources.js).
  item,
  menu,
  period,
  nutritionRow,
  nutritionRows,
  text,
  isoDate,
  sourceDate,
  safeDetailLink,
}
