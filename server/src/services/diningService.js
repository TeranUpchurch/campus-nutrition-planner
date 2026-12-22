const { DINING_SCHOOLS } = require('../data/diningSchools')
const { parseBonAppetitMenu } = require('./bonAppetitParser')
const {
  loadHarvard,
  parseDavis,
  parseTexas,
  parseUcla,
  parseDishDetails,
} = require('./campusMenuSources')
const { OPEN_SOURCES } = require('./openMenuSources')
const { createRobotsCheck } = require('./robots')
const ApiError = require('../utils/ApiError')

const CACHE_TTL_MS = 5 * 60 * 1000
// Says who is asking and links to the site, so a dining office can see what uses
// its menus and how to reach us (docs/DATA_SOURCES.md, AGENT_NOTES issues 39 and 82).
const USER_AGENT = 'CampusNutritionPlanner/1.0 (+https://campus-nutrition.netlify.app)'
const RETRY_DELAY_MS = 60 * 1000
const MAX_PAGE_BYTES = 4 * 1024 * 1024
// Room for every school x 16 bookable dates (21 x 16 = 336); a smaller cache let
// anyone cycling dates force a fresh scrape on every request (AGENT_NOTES issue 64).
const MENU_CACHE_SIZE = 512
// Hosts whose robots.txt asks for a pause between requests (docs/DATA_SOURCES.md).
const HOST_SPACING_MS = { 'www.bu.edu': 15000 }
// The browser gives a menu request 20 s and the fetch itself may take 10 s, so a
// request waits at most 8 s for its turn; past that it fails (a cached menu is
// still shown) instead of queueing students behind each other.
const MAX_HOST_WAIT_MS = 8000

function campusDate(now, timezone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const get = (type) => parts.find((part) => part.type === type).value
  return `${get('year')}-${get('month')}-${get('day')}`
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const timestamp = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value
}

function dateIsInRange(date, today) {
  if (!isValidDate(date)) return false
  const daysAway = (Date.parse(date) - Date.parse(today)) / 86400000
  return daysAway >= -1 && daysAway <= 14
}

/**
 * Some sites publish food and station names all in lower case ("general tso's
 * chicken", "the flatiron"). Those get a capital first letter; a name with any
 * capital already (such as "iced latte w/ IPA") is left as the site wrote it.
 */
function tidyName(name) {
  return typeof name === 'string' && name === name.toLowerCase()
    ? name.charAt(0).toUpperCase() + name.slice(1)
    : name
}

function tidyNames(menu) {
  return {
    ...menu,
    meals: menu.meals.map((meal) => ({
      ...meal,
      stations: meal.stations.map((station) => ({
        ...station,
        name: tidyName(station.name),
        items: station.items.map((item) => ({ ...item, name: tidyName(item.name) })),
      })),
    })),
  }
}

function createDiningService({
  fetchImpl = fetch,
  now = () => new Date(),
  // Scraper failures used to be swallowed, so broken parsers were invisible in
  // production logs (issues 7, 18). Never log page contents, only the reason.
  log = (message) => console.warn(message),
  menuCacheSize = MENU_CACHE_SIZE,
  hostSpacing = HOST_SPACING_MS,
  // On for the real service (below); tests that count requests leave it off.
  checkRobots = false,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  const cache = new Map()
  const pending = new Map()
  const documents = new Map()
  const nextSlot = new Map()
  const mayRead = checkRobots
    ? createRobotsCheck({ fetchImpl, now, userAgent: USER_AGENT })
    : async () => true

  async function waitForHost(url) {
    const { host } = new URL(url)
    const gap = Object.hasOwn(hostSpacing, host) ? hostSpacing[host] : 0
    if (!gap) return
    const time = now().getTime()
    const slot = Math.max(time, nextSlot.get(host) ?? 0)
    if (slot - time > MAX_HOST_WAIT_MS) throw new Error('Dining source asked for a pause')
    nextSlot.set(host, slot + gap)
    if (slot > time) await sleep(slot - time)
  }

  async function fetchDocument(url, type = 'text/html') {
    if (!(await mayRead(url)))
      throw Object.assign(new Error('robots.txt disallows this page'), { disallowed: true })
    await waitForHost(url)
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
      headers: { Accept: type, 'User-Agent': USER_AGENT },
    })
    if (!response.ok || !response.headers.get('content-type')?.includes(type) || !response.body)
      throw Object.assign(new Error(`Invalid dining source response (${response.status})`), {
        status: response.status,
      })
    const reader = response.body.getReader()
    const chunks = []
    let size = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_PAGE_BYTES) {
        await reader.cancel()
        throw new Error('Dining source page is too large')
      }
      chunks.push(Buffer.from(value))
    }
    return Buffer.concat(chunks).toString('utf8')
  }

  function cachedDocument(url, type, ttl, parse = (value) => value) {
    const current = documents.get(url)
    if (current && current.expiresAt > now().getTime()) return current.result
    const entry = { expiresAt: Infinity }
    entry.result = fetchDocument(url, type)
      .then((body) => {
        const result = parse(body)
        entry.expiresAt = now().getTime() + ttl
        return result
      })
      .catch((error) => {
        if (documents.get(url) === entry) documents.delete(url)
        throw error
      })
    if (documents.size >= 128) documents.delete(documents.keys().next().value)
    documents.set(url, entry)
    return entry.result
  }

  async function loadSchoolMenu(school, date, today) {
    const { sourceUrl } = school.cafe
    const open = school.source && OPEN_SOURCES[school.source.type]
    if (open)
      return open.load(school, date, {
        fetchDocument,
        // For feeds that carry every day at once: one download serves each date.
        fetchCached: (url, type, parse) => cachedDocument(url, type, CACHE_TTL_MS, parse),
        today,
      })
    switch (school.id) {
      case 'ut-austin': {
        const feedUrl = new URL('data_all_endpoint.php?menu=1', sourceUrl).href
        const feed = await cachedDocument(feedUrl, 'application/json', CACHE_TTL_MS, JSON.parse)
        return parseTexas(feed, school, date)
      }
      case 'uc-davis':
        return parseDavis(await cachedDocument(sourceUrl, 'text/html', CACHE_TTL_MS), school, date)
      case 'ucla': {
        const url = `${sourceUrl}?date=${date}`
        return parseUcla(await fetchDocument(url), school, date, url)
      }
      case 'harvard':
        return loadHarvard(school, date, fetchDocument)
      default: {
        const url = `${sourceUrl}${date}/`
        return {
          ...parseBonAppetitMenu(await fetchDocument(url), { school, date }),
          sourceUrl: url,
        }
      }
    }
  }

  async function getDiningMenu(schoolId, requestedDate) {
    const school = Object.hasOwn(DINING_SCHOOLS, schoolId) ? DINING_SCHOOLS[schoolId] : null
    if (!school) throw new ApiError(404, 'This school is not available yet.')
    const currentTime = now()
    const today = campusDate(currentTime, school.timezone)
    const date = requestedDate === undefined ? today : requestedDate
    if (!isValidDate(date)) throw new ApiError(400, 'Choose a valid menu date (YYYY-MM-DD).')
    if (!dateIsInRange(date, today))
      throw new ApiError(400, 'Choose a menu date between yesterday and the next two weeks.')
    const key = `${schoolId}:${date}`
    const cached = cache.get(key)
    const time = currentTime.getTime()
    if (cached && time - cached.fetchedAt < CACHE_TTL_MS) {
      // Least-recently-used order: a hit moves the entry to the end.
      cache.delete(key)
      cache.set(key, cached)
      return { ...cached.data, stale: false }
    }
    if (cached?.retryAfter > time) return { ...cached.data, stale: true }
    if (pending.has(key)) return pending.get(key)

    const request = (async () => {
      try {
        const menu = tidyNames(await loadSchoolMenu(school, date, today))
        const data = {
          ...menu,
          availableDates: menu.availableDates.filter((option) => dateIsInRange(option.date, today)),
          fetchedAt: now().toISOString(),
        }
        if (!data.meals?.length) log(`Dining menu empty: school=${school.id} date=${date}`)
        cache.delete(key)
        while (cache.size >= menuCacheSize) cache.delete(cache.keys().next().value)
        cache.set(key, { data, fetchedAt: now().getTime() })
        return { ...data, stale: false }
      } catch (error) {
        log(
          `Dining source failed: school=${school.id} date=${date}` +
            ` stale=${Boolean(cached)} reason=${String(error?.message).slice(0, 200)}`,
        )
        if (error?.disallowed) {
          cache.delete(key)
          throw new ApiError(
            502,
            `${school.name} asks apps not to read its menu. View the dining website, or log your food another way.`,
          )
        }
        if (cached) {
          cached.retryAfter = now().getTime() + RETRY_DELAY_MS
          return { ...cached.data, stale: true }
        }
        throw new ApiError(
          502,
          `${school.name} dining information could not be loaded. Try again or view the dining website.`,
        )
      }
    })()
    pending.set(key, request)
    try {
      return await request
    } finally {
      pending.delete(key)
    }
  }

  async function getDiningFood(schoolId, date, mealId, stationId, itemId) {
    const menu = await getDiningMenu(schoolId, date)
    const station = menu.meals
      .find(({ id }) => id === mealId)
      ?.stations.find(({ id }) => id === stationId)
    const food = station?.items.find(({ id }) => id === itemId)
    if (!food) throw new ApiError(404, 'This food is no longer on the selected menu.')
    if (!food.detailUrl) return food
    const detail = OPEN_SOURCES[DINING_SCHOOLS[schoolId].source?.type]?.detail ?? {
      type: 'text/html',
      parse: (html) => parseDishDetails(html, schoolId),
    }
    try {
      const details = await cachedDocument(food.detailUrl, detail.type, CACHE_TTL_MS, detail.parse)
      return {
        ...food,
        ...details,
        name: details.name ? tidyName(details.name) : food.name,
        labels: [...new Set([...food.labels, ...(details.labels ?? [])])],
        nutrition: details.nutrition.length ? details.nutrition : food.nutrition,
      }
    } catch (error) {
      log(
        `Dining food details failed: school=${schoolId} reason=${String(error?.message).slice(0, 200)}`,
      )
      throw new ApiError(
        502,
        'The published nutrition could not be loaded. Try again or open the official food details.',
      )
    }
  }

  return { getDiningMenu, getDiningFood }
}

const diningService = createDiningService({ checkRobots: true })
module.exports = { ...diningService, createDiningService, campusDate, isValidDate, USER_AGENT }
