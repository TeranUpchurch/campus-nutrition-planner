const { foodFromProduct, normalizeBarcode } = require('../../../shared/barcode.js')

// Open Food Facts asks apps to identify themselves (no contact details of users).
const USER_AGENT = 'CampusNutritionPlanner/1.0 (+https://campus-nutrition.netlify.app)'
const BASE_URL = 'https://world.openfoodfacts.org/api/v2/product/'
const FIELDS =
  'product_name,product_name_en,brands,serving_size,serving_quantity,ingredients_text,ingredients_text_en,nutriments'
const MAX_BYTES = 256 * 1024
const FOUND_TTL_MS = 24 * 60 * 60 * 1000
const MISSING_TTL_MS = 60 * 60 * 1000
const CACHE_SIZE = 500
const MAX_ACTIVE = 4

/**
 * Looks up packaged foods by barcode on Open Food Facts (plan task M13). The
 * server makes the request so students' browsers never contact a third party
 * and the client's security policy stays closed. Results are cached, and at
 * most a few lookups run at once, to stay well inside OFF's 100 reads a minute.
 */
function createBarcodeService({ fetchImpl = fetch, now = () => Date.now() } = {}) {
  const cache = new Map()
  let active = 0

  async function fetchProduct(code) {
    const response = await fetchImpl(`${BASE_URL}${code}.json?fields=${FIELDS}`, {
      signal: AbortSignal.timeout(6000),
      redirect: 'error',
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
    })
    if (response.status === 404) {
      await response.body?.cancel()
      return null
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel()
      throw new Error(`BARCODE_UPSTREAM_${response.status}`)
    }
    const reader = response.body.getReader()
    const chunks = []
    let size = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES) {
        await reader.cancel()
        throw new Error('BARCODE_UPSTREAM_TOO_LARGE')
      }
      chunks.push(Buffer.from(value))
    }
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    return data?.status === 1 ? foodFromProduct(code, data.product) : null
  }

  return {
    /** { food } for a product, { food: null } when unknown; throws BARCODE_INVALID or upstream errors. */
    async lookup(value) {
      const code = normalizeBarcode(value)
      if (!code) throw new Error('BARCODE_INVALID')
      const cached = cache.get(code)
      if (cached && cached.expiresAt > now()) return { food: cached.food }
      if (active >= MAX_ACTIVE) throw new Error('BARCODE_BUSY')
      active += 1
      try {
        const food = await fetchProduct(code)
        if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value)
        cache.set(code, { food, expiresAt: now() + (food ? FOUND_TTL_MS : MISSING_TTL_MS) })
        return { food }
      } finally {
        active -= 1
      }
    },
  }
}

module.exports = { createBarcodeService }
