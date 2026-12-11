const { load } = require('cheerio')

function plainText(value) {
  const $ = load(typeof value === 'string' ? value : String(value ?? ''), null, false)
  $('script, style').remove()
  $('br').replaceWith(' ')
  return $.root().text().replace(/\s+/g, ' ').trim()
}

/** Read embedded JSON without executing any of the upstream page's JavaScript. */
function readJsonValue(html, offset) {
  const start = html.slice(offset).search(/\S/)
  if (start < 0) throw new Error('Missing menu data')
  const index = offset + start
  if (html[index] !== '{' && html[index] !== '[') throw new Error('Unexpected menu data')
  let depth = 0
  let quoted = false
  let escaped = false
  for (let i = index; i < html.length; i += 1) {
    const char = html[i]
    if (quoted) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') quoted = false
    } else if (char === '"') quoted = true
    else if (char === '{' || char === '[') depth += 1
    else if (char === '}' || char === ']') {
      depth -= 1
      if (depth === 0) return JSON.parse(html.slice(index, i + 1))
    }
  }
  throw new Error('Incomplete menu data')
}

function safeLink(value, baseUrl, allowedHosts) {
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    const url = new URL(value, baseUrl)
    if (url.protocol !== 'https:' || !allowedHosts.includes(url.hostname)) return null
    return url.href
  } catch {
    return null
  }
}

function normalizeMenuItem(raw, id) {
  const nutrition = Object.entries(raw.nutrition_details || {})
    .filter(([, nutrient]) => nutrient && nutrient.value !== '' && nutrient.value != null)
    .map(([key, nutrient]) => ({
      id: key,
      label: plainText(nutrient.label || key),
      value: plainText(nutrient.value),
      unit: plainText(nutrient.unit),
    }))
  if (
    !nutrition.some((nutrient) => nutrient.id === 'calories') &&
    raw.nutrition?.kcal !== '' &&
    raw.nutrition?.kcal != null
  ) {
    nutrition.unshift({
      id: 'calories',
      label: 'Calories',
      value: plainText(raw.nutrition.kcal),
      unit: 'kcal',
    })
  }
  return {
    id: String(raw.id || id),
    name: plainText(raw.label),
    description: plainText(raw.description),
    ingredients: plainText(raw.ingredients),
    labels: [
      ...new Set(
        Object.values(raw.cor_icon || {})
          .map(plainText)
          .filter(Boolean),
      ),
    ],
    nutrition,
    price: plainText(raw.price),
    sizes: (Array.isArray(raw.sizes) ? raw.sizes : []).map((size) => ({
      label: plainText(size.size),
      portion: plainText(size.portion),
      unit: plainText(size.uom),
      price: plainText(size.price),
    })),
    subStation: plainText(raw.sub_station),
  }
}

function parseBonAppetitMenu(html, { school, date }) {
  const $ = load(html)
  const itemsAssignment = /Bamco\.menu_items\s*=\s*/.exec(html)
  // A café with nothing published that day (a break, a closed day) still has its
  // café menu and hours, but no meal panels and no menu data. Anything else
  // without menu data is a page we do not understand.
  const closedDay =
    !itemsAssignment &&
    !/Bamco\.dayparts/.test(html) &&
    $('.site-panel--cafenav').length > 0 &&
    $('.site-panel--daypart').length === 0
  if ((!itemsAssignment && !closedDay) || !$('#cafe-hours').length)
    throw new Error('Dining website format changed')
  const rawItems = itemsAssignment
    ? readJsonValue(html, itemsAssignment.index + itemsAssignment[0].length)
    : {}
  const items = new Map(
    Object.entries(rawItems).map(([id, item]) => [String(id), normalizeMenuItem(item, id)]),
  )
  const meals = []
  for (const match of html.matchAll(/Bamco\.dayparts\[['"]([^'"]+)['"]\]\s*=\s*/g)) {
    const raw = readJsonValue(html, match.index + match[0].length)
    meals.push({
      id: String(raw.id || match[1]),
      name: plainText(raw.label),
      hours: plainText(raw.time_formatted || `${raw.starttime || ''} - ${raw.endtime || ''}`),
      message: plainText(raw.message),
      stations: (raw.stations || []).map((station) => ({
        id: String(station.id),
        name: plainText(station.label),
        note: plainText(station.note),
        price: plainText(station.price),
        items: (station.items || []).map((id) => {
          const item = items.get(String(id))
          if (!item) throw new Error('A published menu item is missing from the source data')
          return item
        }),
      })),
    })
  }

  const hoursRows = (selector) =>
    $(selector)
      .map((index, row) => ({
        name: plainText($(row).find('.pull-left').text()),
        hours: plainText($(row).find('.pull-right').text()),
      }))
      .get()
      .filter((row) => row.name && row.hours)
  const sourceHost = new URL(school.cafe.sourceUrl).hostname
  const allowedHosts = [sourceHost, 'legacy.cafebonappetit.com']
  const availableDates = $('#site-panel__cafenav-popup--days a')
    .map((index, link) => {
      const href = safeLink($(link).attr('href'), school.cafe.sourceUrl, [sourceHost])
      const match = href?.match(/\/(\d{4}-\d{2}-\d{2})\/$/)
      return match ? { date: match[1], label: plainText($(link).text()) } : null
    })
    .get()
  const otherCafes = $('#site-panel__cafenav-popup--cafes a')
    .map((index, link) => {
      const url = safeLink($(link).attr('href'), school.cafe.sourceUrl, [sourceHost])
      return url && url !== school.cafe.sourceUrl && /\/cafe\/[^/]+\/$/.test(new URL(url).pathname)
        ? { name: plainText($(link).text()), url }
        : null
    })
    .get()
  const weeklyMenuUrl = safeLink(
    $('#cafe-hours a[href*="weekly-menu"]').first().attr('href'),
    school.cafe.sourceUrl,
    allowedHosts,
  )
  return {
    school: { id: school.id, name: school.name },
    cafe: {
      name: school.cafe.name,
      sourceUrl: school.cafe.sourceUrl,
      weeklyMenuUrl,
      currentStatus: plainText($('#cafe-hours .site-panel__cafeinfo-currently').text()),
    },
    timezone: school.timezone,
    date,
    availableDates,
    hours: {
      daily: hoursRows('#cafe-hours .site-panel__cafeinfo-hours li'),
      weekly: hoursRows('#cafe-hours .day-part'),
    },
    meals,
    otherCafes,
  }
}

module.exports = { parseBonAppetitMenu, plainText }
