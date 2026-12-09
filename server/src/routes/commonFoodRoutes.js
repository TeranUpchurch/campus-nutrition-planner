const { readFileSync } = require('node:fs')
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

const catalog = readFileSync(join(__dirname, '../data/commonFoods.ndjson'), 'utf8')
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
const byId = new Map(catalog.map(({ food }) => [food.id, food]))
const featured = [...featuredNames.keys()].flatMap((id) => (byId.has(id) ? [byId.get(id)] : []))
const resultLimit = 24

function searchFoods(query) {
  const terms = query.split(' ').map((term) => (term === 'burgers' ? 'burger' : term))
  const matches = []
  for (const { food, title, words, primaryWords } of catalog) {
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

router.get('/common-foods', (req, res) => {
  const query = req.query.q ?? ''
  if (typeof query !== 'string' || query.length > 100)
    return res.status(400).json({ message: 'Use a search of up to 100 characters.' })
  const normalized = searchText(query)
  res.set('Cache-Control', 'public, max-age=300')
  if (!query.trim()) return res.json({ foods: featured, more: false })
  return res.json(normalized ? searchFoods(normalized) : { foods: [], more: false })
})

module.exports = router
