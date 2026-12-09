const { readFile } = require('node:fs/promises')
const { join } = require('node:path')
const { Router } = require('express')

const router = Router()
const featuredNames = new Map([
  [2708614, 'Cheese pizza (restaurant style)'],
  [2708543, 'Chicken and cheese burrito'],
  [2708953, 'Chicken fried rice'],
  [2706888, 'Cheeseburger'],
  [2708811, 'Mac and cheese'],
  [2708380, 'Oatmeal'],
  [2705421, 'Plain Greek yogurt'],
  [2709215, 'Apple, raw'],
  [2709224, 'Banana, raw'],
])
const searchPriority = new Set([
  ...featuredNames.keys(),
  2706920, // Hamburger, unspecified
  2706907, // Double cheeseburger with two medium patties on a white bun
])

function searchText(value) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const compoundWords = {
  burgers: ['burger'],
  hamburger: ['burger'],
  hamburgers: ['burger'],
  cheeseburger: ['cheese', 'burger'],
  cheeseburgers: ['cheese', 'burger'],
  chiliburger: ['chili', 'burger'],
  chiliburgers: ['chili', 'burger'],
}

function searchWords(text) {
  const words = searchText(text).split(' ')
  return words.flatMap((word) =>
    Object.hasOwn(compoundWords, word) ? [word, ...compoundWords[word]] : [word],
  )
}

const CATALOG_PATH = join(__dirname, '../data/commonFoods.ndjson')

function buildCatalog(text) {
  const entries = text
    .trim()
    .split('\n')
    .map((line) => {
      const food = JSON.parse(line)
      const name = featuredNames.get(food.id) ?? food.name.replace(/, NFS$/, '')
      const title = searchText(name)
      const words = searchWords(name === food.name ? name : `${name} ${food.name}`)
      const primaryWords = searchWords(name.split(/[,()]/, 1)[0])
      return { food: { ...food, name }, title, words, primaryWords }
    })
  const byId = new Map(entries.map(({ food }) => [food.id, food]))
  const featured = [...featuredNames.keys()].flatMap((id) => (byId.has(id) ? [byId.get(id)] : []))
  return { entries, featured }
}

// The 3 MB catalog is read when first needed, not at require time, so a cold start
// can answer requests sooner (AGENT_NOTES issue 14). server.js warms it right after
// listening. A failed read is not remembered, so the next search tries again.
let catalogPromise = null
function loadCatalog({ read = () => readFile(CATALOG_PATH, 'utf8') } = {}) {
  catalogPromise ??= Promise.resolve()
    .then(read)
    .then(buildCatalog)
    .catch((error) => {
      catalogPromise = null
      throw error
    })
  return catalogPromise
}
const resultLimit = 24

function searchFoods(catalog, query) {
  const terms = query.split(' ').map((term) => (term === 'burgers' ? 'burger' : term))
  const matches = []
  for (const { food, title, words, primaryWords } of catalog.entries) {
    const exact = terms.every((term) => words.includes(term))
    if (!exact && !terms.every((term) => words.some((word) => word.startsWith(term)))) continue
    let score = exact ? 4 : 0
    // Prefer the food itself over a preparation detail, ingredient, or restaurant name.
    if (terms.every((term) => primaryWords.includes(term))) score += 4
    if (searchPriority.has(food.id)) score += 4
    if (title === query) score += 8
    else if (title.startsWith(`${query} `)) score += 3
    else if (title.includes(` ${query}`)) score += 2
    matches.push({ food, score })
  }
  matches.sort((a, b) => b.score - a.score || a.food.name.length - b.food.name.length)
  return {
    foods: matches.slice(0, resultLimit).map(({ food }) => food),
    more: matches.length > resultLimit,
  }
}

// The search scans the whole catalog synchronously, blocking other requests on a
// small instance (issue 48). Popular queries repeat, so remember recent results.
const RESULT_CACHE_SIZE = 200
const resultCache = new Map()

function cachedSearch(catalog, normalized) {
  if (resultCache.has(normalized)) {
    const result = resultCache.get(normalized)
    resultCache.delete(normalized)
    resultCache.set(normalized, result) // most recently used last
    return result
  }
  const result = searchFoods(catalog, normalized)
  if (resultCache.size >= RESULT_CACHE_SIZE) resultCache.delete(resultCache.keys().next().value)
  resultCache.set(normalized, result)
  return result
}

router.get('/common-foods', async (req, res) => {
  const query = req.query.q ?? ''
  if (typeof query !== 'string' || query.length > 100)
    return res.status(400).json({ message: 'Use a search of up to 100 characters.' })
  const normalized = searchText(query)
  // A read error goes to the app's error handler (500 with a generic message).
  const catalog = await loadCatalog()
  res.set('Cache-Control', 'public, max-age=300')
  if (!query.trim()) return res.json({ foods: catalog.featured, more: false })
  return res.json(normalized ? cachedSearch(catalog, normalized) : { foods: [], more: false })
})

module.exports = router
module.exports.loadCatalog = loadCatalog
module.exports.resetCatalogForTests = () => {
  catalogPromise = null
  resultCache.clear()
}
